import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import { CELLS_PER_SECTION, CELL_LENGTH, MAX_SECTIONS, MAX_STRIPS, cellCount, pathPoints } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import type { Placement } from '../techart/materials.ts';

const MAX_CELLS = MAX_SECTIONS * CELLS_PER_SECTION;

/**
 * Lays vertices along the moving strips. Everything on a strip carries the slot it
 * belongs to and never changes when the strip moves. The shader adds how far the strip
 * has travelled, looks up that place on the path, and puts the vertex there. So moving
 * a whole strip, land and trees and all, changes one number.
 */
export class StripPlacement implements Placement {
  readonly name = 'strip';
  readonly #texture = new DataTexture(
    new Float32Array(MAX_CELLS * MAX_STRIPS * 4),
    MAX_CELLS,
    MAX_STRIPS,
    RGBAFormat,
    FloatType,
  );
  readonly uniforms = {
    /** One texel per cell of path: x, y, and the direction of travel. One row per strip. */
    stripPath: { value: this.#texture },
    /** Cells travelled, modulo the strip's length. The number that moves a strip. */
    stripTravel: { value: new Float32Array(MAX_STRIPS) },
    stripCells: { value: new Float32Array(MAX_STRIPS).fill(1) },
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

    if (this.#paths[index] === strip.path) return;
    this.#paths[index] = strip.path;
    const data = this.#texture.image.data as Float32Array;
    for (const [i, { x, y, angle }] of pathPoints(strip.path).slice(0, cells).entries()) {
      data.set([x, y, Math.cos(angle), Math.sin(angle)], (index * MAX_CELLS + i) * 4);
    }
    this.#texture.needsUpdate = true;
  }

  /**
   * onStrip.x  where along the strip: the slot, minus how far into the cell (0 to 1)
   * onStrip.y  world z
   * onStrip.z  turn around the strip's upward direction, in radians
   * onStrip.w  scale
   * stripBase.x  which strip
   * stripBase.y  metres above the belt
   * Per vertex for the ground, per instance for what stands on it.
   */
  readonly glsl = /* glsl */ `
    uniform highp sampler2D stripPath;
    uniform float stripTravel[${MAX_STRIPS}];
    uniform float stripCells[${MAX_STRIPS}];
    attribute vec4 onStrip;
    attribute vec2 stripBase;

    void place(inout vec3 position, inout vec3 normal) {
      int row = int(stripBase.x + 0.5);
      float cells = stripCells[row];
      float c = cos(onStrip.z);
      float s = sin(onStrip.z);
      vec3 p = position * onStrip.w;
      p = vec3(c * p.x + s * p.z, p.y + stripBase.y, c * p.z - s * p.x);
      vec3 n = vec3(c * normal.x + s * normal.z, normal.y, c * normal.z - s * normal.x);
      float moved = stripTravel[row] - onStrip.x;
      #ifdef BENT
        moved += p.x / float(${CELL_LENGTH});
        p.x = 0.0;
      #endif
      float along = mod(moved, cells);
      float cell = min(floor(along), cells - 1.0);
      int next = cell + 1.5 > cells ? 0 : int(cell) + 1;
      vec4 frame = mix(
        texelFetch(stripPath, ivec2(int(cell), row), 0),
        texelFetch(stripPath, ivec2(next, row), 0),
        along - cell);
      vec2 ahead = normalize(frame.zw);
      vec2 up = vec2(-ahead.y, ahead.x);

      position = vec3(frame.xy + ahead * p.x + up * p.y, onStrip.y + p.z);
      normal = vec3(ahead * n.x + up * n.y, n.z);
    }
  `;

  /**
   * For things too long to stand stiffly on a wheel, such as hills. Each vertex finds
   * its own spot on the path, so the whole thing curls with the strip.
   */
  readonly bent: Placement = {
    name: `${this.name}-bent`,
    uniforms: this.uniforms,
    glsl: `#define BENT\n${this.glsl}`,
  };
}
