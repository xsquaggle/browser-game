import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import { CELLS_PER_SECTION, CELL_LENGTH, MAX_SECTIONS, MAX_STRIPS, PEGS, cellCount } from '../sim/index.ts';
import type { DeepReadonly, PathPoint, Strip } from '../sim/index.ts';
import type { Placement } from '../techart/materials.ts';
import { pointsOf } from './route.ts';
import type { Route } from './route.ts';

/** One point more than there are cells, because an open strip does not end where it starts. */
const MAX_POINTS = MAX_SECTIONS * CELLS_PER_SECTION + 1;

/** Cells after which the pegs of a drum come round again. */
const PEG_CYCLE = PEGS * CELLS_PER_SECTION;

/** Metres by which land may rise over something flat that lies on it. */
const DRAPE = 0.06;

const LOOKUP = /* glsl */ `
    uniform highp sampler2D stripPath;
    uniform float stripTravel[${MAX_STRIPS}];
    uniform float stripCells[${MAX_STRIPS}];
    uniform float stripOpen[${MAX_STRIPS}];
    uniform float stripCount[${MAX_STRIPS}];
    uniform float stripPeg[${MAX_STRIPS}];
    uniform float stripPoints[${MAX_STRIPS}];
    uniform float stripShift[${MAX_STRIPS}];
    attribute vec4 onStrip;
    attribute vec3 stripBase;
    #ifdef DRAPED
    attribute vec4 landLie;
    #endif

    void placeOnStrip(inout vec3 position, inout vec3 normal) {
      int row = int(stripBase.x + 0.5);
      float cells = stripCells[row];
      float c = cos(onStrip.z);
      float s = sin(onStrip.z);
      vec3 p = position * onStrip.w;
      p = vec3(c * p.x + s * p.z, p.y + stripBase.y, c * p.z - s * p.x);
      vec3 n = vec3(c * normal.x + s * normal.z, normal.y, c * normal.z - s * normal.x);

      float along = mod(stripTravel[row] - onStrip.x, cells);
      if (stripPeg[row] >= 0.0) {
        float number = ceil(stripCount[row] - along - 0.001);
        float peg = mod(floor(number / float(${CELLS_PER_SECTION})), float(${PEGS}));
        if (abs(peg - stripPeg[row]) < 0.5) placedHighlight = 1.0;
      }
      #ifdef BENT
        #ifdef DRAPED
        p.y += dot(landLie.xy, p.xz) + dot(landLie.zw, p.xz * p.xz);
        #endif
        // Around a loop it runs on over the seam. On an open strip it stops at either end.
        along += p.x / float(${CELL_LENGTH});
        along = stripOpen[row] > 0.5 ? clamp(along, 0.0, cells) : mod(along, cells);
        p.x = 0.0;
      #endif
      along += stripShift[row];
      float cell = min(floor(along), stripPoints[row] - 1.0);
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

/** A tree is planted at this share of its height. The young trees on the Planter are as tall. */
const SAPLING = 0.55;

/**
 * thingLife.x  when it came up, in seconds on thingClock
 * thingLife.y  when it sets. Until then it wobbles, because turning it over would drop it.
 * thingLife.z  how it comes up: 0 grows, 1 rises as the die lifts off it, 2 is let down from a hand's
 *              breadth above and trots to its spot, 3 fell there from higher up, and simply stands from then on
 * thingLife.w  when it goes. Far in the future for all but the few that are going.
 * thingWay.xyz where it is let down, in metres from its spot: along the strip, up, and to the front
 * thingWay.w   how far the land on the way bulges over the straight line
 */
const LIFE = /* glsl */ `
    /** Metres between a thing and the tool that it ducks under. */
    const float GAP = 0.06;
    attribute vec4 thingLife;
    attribute vec4 thingWay;
    uniform float thingClock;
    uniform highp sampler2D stripHeadroom;

    /** The share of its height that a thing is left with under whatever hangs over it, and how far a mallet has made it start, in metres. */
    vec2 duck() {
      float top = stripBase.z;
      int row = int(stripBase.x + 0.5);
      int cells = int(stripPoints[row] + 0.5);
      float along = mod(stripTravel[row] - onStrip.x, stripCells[row]) + stripShift[row];
      int cell = min(int(along), cells - 1);
      float into = along - float(cell);
      int next = (cell + (into < 0.5 ? cells - 1 : 1)) % cells;
      vec4 here = texelFetch(stripHeadroom, ivec2(cell, row), 0);
      float room = mix(here.x, texelFetch(stripHeadroom, ivec2(next, row), 0).x, abs(into - 0.5));
      // Behind a tool it springs back, a little too far at first.
      float since = max(0.0, here.y + into * float(${CELL_LENGTH}));
      float pressed = clamp(1.0 - (here.z - GAP - stripBase.y) / top, 0.0, 0.8);
      float back = 1.0 - pressed * exp(-1.7 * since) * cos(3.4 * since);
      float start = ceil(onStrip.x) == floor(here.w) ? fract(here.w) : 0.0;
      return vec2(clamp(min((room - GAP - stripBase.y) / top, back), 0.12, 1.1), start);
    }

    /** 0 to 1 with a little overshoot, so that things arrive with a bounce. */
    float springUp(float t) {
      t = clamp(t, 0.0, 1.0) - 1.0;
      return 1.0 + t * t * (2.6 * t + 1.6);
    }

    /** From one angle to another, the short way round. */
    float turnTo(float from, float to, float t) {
      return from + (mod(to - from + 3.1416, 6.2832) - 3.1416) * t;
    }

    /** A sheep on its way. It turns to where it is going, hops there, and turns to stand. */
    void trot(inout vec3 position, inout vec3 normal, float age) {
      float far = length(thingWay.xz);
      float hops = floor(2.0 + far * 0.7);
      float walk = clamp((age - 0.2) / (hops * 0.2), 0.0, 1.0);
      if (far == 0.0 || walk >= 1.0) return;
      float left = 1.0 - walk * walk * (3.0 - 2.0 * walk);
      vec3 away = thingWay.xyz * left;
      away.y += thingWay.w * 4.0 * left * (1.0 - left) + 0.14 * abs(sin(walk * hops * 3.1416));
      // It hung in its sling turned by 0.2.
      float turn = turnTo(0.2, atan(thingWay.z, -thingWay.x), smoothstep(0.08, 0.35, age));
      turn = turnTo(turn, onStrip.z, smoothstep(0.7, 1.0, walk)) - onStrip.z;
      float c = cos(turn);
      float s = sin(turn);
      position.xz = vec2(c * position.x + s * position.z, c * position.z - s * position.x);
      normal.xz = vec2(c * normal.x + s * normal.z, c * normal.z - s * normal.x);
      // placeOnStrip() turns and scales all of this, but the way there is in metres along the strip.
      c = cos(onStrip.z);
      s = sin(onStrip.z);
      position += vec3(c * away.x - s * away.z, away.y, c * away.z + s * away.x) / onStrip.w;
    }

    void live(inout vec3 position, inout vec3 normal) {
      float age = thingClock - thingLife.x;
      // A tree starts at the size of the sapling in the Planter's hand.
      vec2 size = vec2(mix(${SAPLING}, 1.0, springUp(age / 0.35)));
      float lift = 0.0;
      if (thingLife.z > 2.5) {
        size = vec2(1.0);
      } else if (thingLife.z > 1.5) {
        // The Shepherd's crook lets go this far above the land.
        float fall = clamp(age / 0.16, 0.0, 1.0);
        lift = 0.35 * (1.0 - fall * fall);
        float land = clamp((age - 0.16) / 0.25, 0.0, 1.0);
        float squash = 0.25 * sin(land * 3.1416) * (1.0 - land);
        size = vec2(1.0 + squash, 1.0 - squash);
      } else if (thingLife.z > 0.5) {
        // The die is what holds it down, see below. Once free it settles on its foundations.
        float settles = clamp((age - 0.7) / 0.35, 0.0, 1.0);
        size = vec2(1.0, 1.0 + 0.08 * sin(settles * 6.2832) * (1.0 - settles));
      }

      // The moment it sets, it stamps its foot.
      float set = thingClock - thingLife.y;
      if (set > 0.0 && set < 0.5) size.y *= 1.0 - 0.16 * exp(-set * 9.0) * cos(set * 30.0);

      float gone = clamp((thingClock - thingLife.w) / 0.22, 0.0, 1.0);
      size *= vec2(1.0 + 0.4 * gone, 1.0 - gone);
      if (age < 0.0 || gone >= 1.0) size = vec2(0.0);

      // A machine has only just let go of what is new, and is still in its place. A house comes up under the
      // die and as wide as it will be, and a sheep takes longer to get out from under the crook.
      bool house = thingLife.z > 0.5 && thingLife.z < 1.5;
      bool sheep = thingLife.z > 1.5 && thingLife.z < 2.5;
      float old = smoothstep(0.0, 0.3, age - (sheep ? 0.7 : 0.4));
      vec2 ducks = duck();
      float free = mix(1.0, ducks.x, house ? 1.0 : old);
      lift += ducks.y;
      size *= vec2(1.0 + 0.4 * (1.0 - free) * old, free);

      position = vec3(position.x * size.x, position.y * size.y + lift, position.z * size.x);

      float restless = clamp(-set * 2.0, 0.0, 1.0);
      float sway = 0.11 * restless * sin(thingClock * 9.0 + onStrip.z * 3.0 + onStrip.y * 5.0);
      float c = cos(sway);
      float s = sin(sway);
      position.xy = vec2(c * position.x + s * position.y, c * position.y - s * position.x);
      normal.xy = vec2(c * normal.x + s * normal.y, c * normal.y - s * normal.x);
      if (sheep) trot(position, normal, age);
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
    /** The running number of the land at the strip's start, modulo one turn of the peg drums. */
    stripCount: { value: new Float32Array(MAX_STRIPS) },
    /** The peg whose sections are lit up, or -1. */
    stripPeg: { value: new Float32Array(MAX_STRIPS).fill(-1) },
    /** Cells that the points stand for. More than the strip has while a scene lays it out. */
    stripPoints: { value: new Float32Array(MAX_STRIPS).fill(1) },
    /** Cells from the first point to the start of the strip. */
    stripShift: { value: new Float32Array(MAX_STRIPS) },
  };
  readonly #points: (readonly PathPoint[])[] = [];
  /** For what stands on the ground. It also pops up, ducks, wobbles until it has set, and goes. */
  readonly things: Placement;

  /** `headroom` is the texture that Headroom fills. */
  constructor(headroom: DataTexture) {
    this.things = {
      name: 'strip-things',
      uniforms: { ...this.uniforms, thingClock: { value: 0 }, stripHeadroom: { value: headroom } },
      glsl: /* glsl */ `${LOOKUP}${LIFE}
        void place(inout vec3 position, inout vec3 normal) {
          live(position, normal);
          placeOnStrip(position, normal);
        }
      `,
    };
    // Linear filtering of float textures is an extension, so the shader blends by hand.
    this.#texture.minFilter = this.#texture.magFilter = NearestFilter;
  }

  /**
   * `alpha` is how far the frame lies between the last tick (0) and the next (1). `peg` is the
   * one whose land lights up, and `route` is where a scene has laid the strip.
   */
  sync(index: number, strip: DeepReadonly<Strip>, alpha: number, peg: number | null, route: Route | null = null): void {
    const cells = cellCount(strip);
    const travelled = strip.steps + strip.phase - strip.moved * (1 - alpha);
    // Wrapped here, in double precision. The full number would run out of digits.
    this.uniforms.stripTravel.value[index] = (travelled + cells - (route?.start ?? 0)) % cells;
    this.uniforms.stripCells.value[index] = cells;
    this.uniforms.stripOpen.value[index] = strip.joined && !route ? 0 : 1;
    this.uniforms.stripCount.value[index] = travelled % PEG_CYCLE;
    this.uniforms.stripPeg.value[index] = peg ?? -1;

    const points = route?.points ?? pointsOf(strip.path);
    this.uniforms.stripPoints.value[index] = points.length - 1;
    this.uniforms.stripShift.value[index] = route?.shift ?? 0;

    if (this.#points[index] === points) return;
    if (points.length > MAX_POINTS) throw new Error(`Strip "${strip.id}" is laid on ${points.length} points, and there is room for ${MAX_POINTS}`);
    this.#points[index] = points;
    const data = this.#texture.image.data as Float32Array;
    for (const [i, { x, y, angle }] of points.entries()) {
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
   * stripBase.z  how tall it stands, for things that duck under a tool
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

  /**
   * For what lies flat on the ground, on hills as well. It follows the slope and the curve of the land.
   * landLie  how the land goes on from there, as Arrivals.lieAt() has it
   */
  readonly draped: Placement = {
    name: 'strip-draped',
    uniforms: this.uniforms,
    glsl: /* glsl */ `#define BENT\n#define DRAPED\n${LOOKUP}
      void place(inout vec3 position, inout vec3 normal) {
        placeOnStrip(position, normal);
        // Between its corners the land is rounder than it is. A step towards the eye changes nothing
        // in the picture, but the land no longer pokes through.
        position += normalize(cameraPosition - position) * ${DRAPE};
      }
    `,
  };
}
