import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import { CELLS_PER_SECTION, CELL_LENGTH, MAX_SECTIONS, MAX_STRIPS, cellCount, pathPoints } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import type { Placement } from '../techart/materials.ts';

/** One point more than there are cells, because an open strip does not end where it starts. */
const MAX_POINTS = MAX_SECTIONS * CELLS_PER_SECTION + 1;

const LOOKUP = /* glsl */ `
    uniform highp sampler2D stripPath;
    uniform float stripTravel[${MAX_STRIPS}];
    uniform float stripCells[${MAX_STRIPS}];
    uniform float stripOpen[${MAX_STRIPS}];
    attribute vec4 onStrip;
    attribute vec2 stripBase;

    void placeOnStrip(inout vec3 position, inout vec3 normal) {
      int row = int(stripBase.x + 0.5);
      float cells = stripCells[row];
      float c = cos(onStrip.z);
      float s = sin(onStrip.z);
      vec3 p = position * onStrip.w;
      p = vec3(c * p.x + s * p.z, p.y + stripBase.y, c * p.z - s * p.x);
      vec3 n = vec3(c * normal.x + s * normal.z, normal.y, c * normal.z - s * normal.x);

      float along = mod(stripTravel[row] - onStrip.x, cells);
      #ifdef BENT
        // Around a loop it runs on over the seam. On an open strip it stops at either end.
        along += p.x / float(${CELL_LENGTH});
        along = stripOpen[row] > 0.5 ? clamp(along, 0.0, cells) : mod(along, cells);
        p.x = 0.0;
      #endif
      float cell = min(floor(along), cells - 1.0);
      vec4 frame = mix(
        texelFetch(stripPath, ivec2(int(cell), row), 0),
        texelFetch(stripPath, ivec2(int(cell) + 1, row), 0),
        along - cell);
      vec2 ahead = normalize(frame.zw);
      vec2 up = vec2(-ahead.y, ahead.x);

      position = vec3(frame.xy + ahead * p.x + up * p.y, onStrip.y + p.z);
      normal = vec3(ahead * n.x + up * n.y, n.z);
    }
`;

/**
 * thingLife.x  when it came up, in seconds on thingClock
 * thingLife.y  when it sets. Until then it wobbles, because turning it over would drop it.
 * thingLife.z  how it comes up: 0 grows, 1 unfolds upwards, 2 is let down from above
 * thingLife.w  when it goes. Far in the future for all but the few that are going.
 */
const LIFE = /* glsl */ `
    attribute vec4 thingLife;
    uniform float thingClock;

    /** 0 to 1 with a little overshoot, so that things arrive with a bounce. */
    float springUp(float t) {
      t = clamp(t, 0.0, 1.0) - 1.0;
      return 1.0 + t * t * (2.6 * t + 1.6);
    }

    void live(inout vec3 position, inout vec3 normal) {
      float age = thingClock - thingLife.x;
      vec2 size = vec2(springUp(age / 0.35));
      float lift = 0.0;
      if (thingLife.z > 1.5) {
        float fall = clamp(age / 0.4, 0.0, 1.0);
        lift = 1.4 * (1.0 - fall * fall);
        float land = clamp((age - 0.4) / 0.25, 0.0, 1.0);
        float squash = 0.25 * sin(land * 3.1416) * (1.0 - land);
        size = vec2(1.0 + squash, 1.0 - squash) * smoothstep(0.0, 0.1, age);
      } else if (thingLife.z > 0.5) {
        size = vec2(springUp(age / 0.2), springUp((age - 0.08) / 0.3));
      }

      // The moment it sets, it stamps its foot.
      float set = thingClock - thingLife.y;
      if (set > 0.0 && set < 0.5) size.y *= 1.0 - 0.16 * exp(-set * 9.0) * cos(set * 30.0);

      float gone = clamp((thingClock - thingLife.w) / 0.22, 0.0, 1.0);
      size *= vec2(1.0 + 0.4 * gone, 1.0 - gone);
      if (age < 0.0 || gone >= 1.0) size = vec2(0.0);

      position = vec3(position.x * size.x, position.y * size.y + lift, position.z * size.x);

      float restless = clamp(-set * 2.0, 0.0, 1.0);
      float sway = 0.11 * restless * sin(thingClock * 9.0 + onStrip.z * 3.0 + onStrip.y * 5.0);
      float c = cos(sway);
      float s = sin(sway);
      position.xy = vec2(c * position.x + s * position.y, c * position.y - s * position.x);
      normal.xy = vec2(c * normal.x + s * normal.y, c * normal.y - s * normal.x);
    }
`;

/**
 * Lays vertices along the moving strips. Everything on a strip carries the slot it
 * belongs to and never changes when the strip moves. The shader adds how far the strip
 * has travelled, looks up that place on the path, and puts the vertex there. So moving
 * a whole strip, land and trees and all, changes one number.
 */
export class StripPlacement implements Placement {
  readonly name = 'strip';
  readonly #texture = new DataTexture(
    new Float32Array(MAX_POINTS * MAX_STRIPS * 4),
    MAX_POINTS,
    MAX_STRIPS,
    RGBAFormat,
    FloatType,
  );
  readonly uniforms = {
    /** One texel per point of the path: x, y, and the direction of travel. One row per strip. */
    stripPath: { value: this.#texture },
    /** Cells travelled, modulo the strip's length. The number that moves a strip. */
    stripTravel: { value: new Float32Array(MAX_STRIPS) },
    stripCells: { value: new Float32Array(MAX_STRIPS).fill(1) },
    /** 1 while the strip has two ends. */
    stripOpen: { value: new Float32Array(MAX_STRIPS) },
  };
  readonly #paths: DeepReadonly<Strip['path']>[] = [];

  constructor() {
    // Linear filtering of float textures is an extension, so the shader blends by hand.
    this.#texture.minFilter = this.#texture.magFilter = NearestFilter;
  }

  /** `alpha` is how far the frame lies between the last tick (0) and the next (1). */
  sync(index: number, strip: DeepReadonly<Strip>, alpha: number): void {
    const cells = cellCount(strip);
    const travelled = strip.steps + strip.phase - strip.moved * (1 - alpha);
    // Wrapped here, in double precision. The full number would run out of digits.
    this.uniforms.stripTravel.value[index] = travelled % cells;
    this.uniforms.stripCells.value[index] = cells;
    this.uniforms.stripOpen.value[index] = strip.joined ? 0 : 1;

    if (this.#paths[index] === strip.path) return;
    this.#paths[index] = strip.path;
    const data = this.#texture.image.data as Float32Array;
    for (const [i, { x, y, angle }] of pathPoints(strip.path).entries()) {
      data.set([x, y, Math.cos(angle), Math.sin(angle)], (index * MAX_POINTS + i) * 4);
    }
    this.#texture.needsUpdate = true;
  }

  /**
   * For what is stiff, such as slats.
   * onStrip.x  where along the strip: the slot, minus how far into the cell (0 to 1)
   * onStrip.y  world z
   * onStrip.z  turn around the strip's upward direction, in radians
   * onStrip.w  scale
   * stripBase.x  which strip
   * stripBase.y  metres above the belt
   */
  readonly glsl = /* glsl */ `${LOOKUP}
    void place(inout vec3 position, inout vec3 normal) {
      placeOnStrip(position, normal);
    }
  `;

  /**
   * For the ground and its hills, which are too long to stand stiffly on a wheel. Each vertex
   * finds its own spot on the path, so the whole thing curls with the strip.
   */
  readonly bent: Placement = { name: 'strip-bent', uniforms: this.uniforms, glsl: `#define BENT\n${this.glsl}` };

  /** For what stands on the ground. It also pops up, wobbles until it has set, and goes. */
  readonly things: Placement = {
    name: 'strip-things',
    uniforms: { ...this.uniforms, thingClock: { value: 0 } },
    glsl: /* glsl */ `${LOOKUP}${LIFE}
      void place(inout vec3 position, inout vec3 normal) {
        live(position, normal);
        placeOnStrip(position, normal);
      }
    `,
  };
}
