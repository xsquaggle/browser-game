import { Box3, DataTexture, FloatType, Matrix4, NearestFilter, RGBAFormat, Sphere, Vector3 } from 'three';
import { restMatrices } from '../models/bounds.ts';
import { LAND_TOP, STRIP_WIDTH } from '../models/measures.ts';
import type { ModelPart } from '../models/types.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, MAX_SECTIONS, MAX_STRIPS, cellCount } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import type { Bay } from './bays.ts';
import { pointOn } from './route.ts';
import type { Route } from './route.ts';

const MAX_CELLS = MAX_SECTIONS * CELLS_PER_SECTION;
/** Cells around the middle of a machine that its tool can reach over. */
const REACH = 16;
const MIDDLE = REACH / 2;
/** Only what hangs over this part of the strip can touch something that stands on it. */
const ACROSS = STRIP_WIDTH / 2 - 0.4;
/** A moving part that is narrower than this hangs over some things and beside others. Only those below it duck. */
const NARROW = ACROSS;
/** Whatever is lower than this belongs to the counterpart below the strip. */
const LEAST_HEIGHT = 0.3;
/** Things begin to duck before the tool: headroom grows by this many metres per cell beside it. */
const SLOPE = 1.1;
/** Cells behind a tool over which things spring back up. */
const RECOVERY = 6;
/** Metres. More room than anything needs. */
const PLENTY = 1e3;
/** Rows of the texture for each strip. */
export const ROWS = 2;

const placed = new Sphere();

/** What hangs over the strip in one kind of machine. */
export interface Underside {
  /** Lowest point of the parts that never move, for each cell of the reach. */
  still: Float32Array;
  /** Outlines of the parts that do, in their own space: x, y, z, x, y, z… And a ball around each. */
  moving: { part: number; outline: Float32Array; ball: Sphere; narrow: Narrow | null }[];
  /**
   * Where the tool hangs lowest while it rests, and how high: all that reaches across the strip, and all that
   * is narrow. Null if nothing ever has to duck.
   */
  tool: { cell: number; height: number; narrowHeight: number } | null;
}

/** Where a narrow part hangs lowest: the middle of that in its own space, and how far it reaches to the front and to the back. */
interface Narrow {
  middle: Vector3;
  half: number;
}

/** `moves` tells which parts have an animation. Parts attached to one of those move too. */
export function undersideOf(parts: readonly ModelPart[], moves: (part: string) => boolean): Underside {
  const still = new Float32Array(REACH).fill(PLENTY);
  const resting = new Float32Array(REACH).fill(PLENTY);
  const narrowResting = new Float32Array(REACH).fill(PLENTY);
  const moving: Underside['moving'] = [];
  const carried = new Set<string>();
  const rest = restMatrices(parts);
  for (const [index, part] of parts.entries()) {
    const moved = moves(part.name) || (part.parent !== undefined && carried.has(part.parent));
    if (moved) carried.add(part.name);
    const edges = overLand(part, rest[index]!);
    const { min, max } = new Box3().setFromPoints(edges);
    const isNarrow = moved && max.z - min.z < NARROW;
    for (const { x, y } of edges) lower(isNarrow ? narrowResting : moved ? resting : still, x, y);
    if (!moved || edges.length === 0) continue;
    const back = rest[index]!.clone().invert();
    const narrow = isNarrow ? lowestThird(edges, min.y, max.y, back) : null;
    // What is narrow may have gaps, such as those between the points of a star, and things stand up in them.
    const outline = (isNarrow ? thinned(edges) : hull(edges)).map((point) => point.applyMatrix4(back));
    moving.push({ part: index, outline: Float32Array.from(outline.flatMap((point) => point.toArray())), ball: new Sphere().setFromPoints(outline), narrow });
  }
  let cell = 0;
  const lowest = (i: number) => Math.min(resting[i]!, still[i]!, narrowResting[i]!);
  for (let i = 1; i < REACH; i++) if (lowest(i) < lowest(cell)) cell = i;
  if (lowest(cell) >= LAND_TOP) return { still, moving, tool: null };
  return { still, moving, tool: { cell, height: Math.min(...resting, ...still), narrowHeight: Math.min(...narrowResting) } };
}

/** A star has a thick hub, but what comes down on the land is the thin tip of a point. */
function lowestThird(edges: readonly Vector3[], bottom: number, top: number, back: Matrix4): Narrow {
  const { min, max } = new Box3().setFromPoints(edges.filter(({ y }) => y <= bottom + (top - bottom) / 3));
  return { middle: new Vector3().lerpVectors(min, max, 0.5).applyMatrix4(back), half: (max.z - min.z) / 2 };
}

function lower(low: Float32Array, x: number, y: number): void {
  // Machines stand over the middle of the cell that they act on.
  const cell = Math.floor(x / CELL_LENGTH + 0.5) + MIDDLE;
  if (cell >= 0 && cell < REACH && y < low[cell]!) low[cell] = y;
}

/** Things begin to duck before the tool is over them. */
function makeWay(low: Float32Array): void {
  for (let i = 1; i < REACH; i++) low[i] = Math.min(low[i]!, low[i - 1]! + SLOPE);
  for (let i = REACH - 2; i >= 0; i--) low[i] = Math.min(low[i]!, low[i + 1]! + SLOPE);
}

/** Points along the edges of a part, at most half a cell apart, wherever it hangs over the land. */
function overLand({ geometry }: ModelPart, rest: Matrix4): Vector3[] {
  const position = geometry.getAttribute('position');
  const index = geometry.index;
  const corners = index ? index.count : position.count;
  const points: Vector3[] = [];
  for (let i = 0; i < corners; i += 3) {
    let shape = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(rest));
    shape = cut(shape, ({ z }) => ACROSS - z);
    shape = cut(shape, ({ z }) => ACROSS + z);
    shape = cut(shape, ({ y }) => y - LEAST_HEIGHT);
    for (const [k, from] of shape.entries()) points.push(...between(from, shape[(k + 1) % shape.length]!));
  }
  return points;
}

/** From one point up to the next, without the last. */
function between(from: Vector3, to: Vector3): Vector3[] {
  const steps = Math.max(1, Math.ceil(from.distanceTo(to) / (CELL_LENGTH / 2)));
  return Array.from({ length: steps }, (_, i) => new Vector3().lerpVectors(from, to, i / steps));
}

/** The part of a flat shape where `inside` is not negative. */
function cut(shape: Vector3[], inside: (point: Vector3) => number): Vector3[] {
  return shape.flatMap((from, i) => {
    const to = shape[(i + 1) % shape.length]!;
    const a = inside(from);
    const b = inside(to);
    const kept = a >= 0 ? [from] : [];
    if (a >= 0 !== b >= 0) kept.push(new Vector3().lerpVectors(from, to, a / (a - b)));
    return kept;
  });
}

/** The lowest point out of every square, two of them to a cell, as the audience sees them. */
function thinned(points: readonly Vector3[]): Vector3[] {
  const kept = new Map<string, Vector3>();
  for (const point of points) {
    const square = `${Math.round((point.x / CELL_LENGTH) * 2)},${Math.round((point.y / CELL_LENGTH) * 2)}`;
    const other = kept.get(square);
    if (!other || point.y < other.y) kept.set(square, point);
  }
  return [...kept.values()];
}

/** The outline of a cloud of points as the audience sees it, with points along its edges too. */
function hull(points: readonly Vector3[]): Vector3[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const side = (from: readonly Vector3[]): Vector3[] => {
    const kept: Vector3[] = [];
    for (const point of from) {
      while (kept.length > 1) {
        const [a, b] = kept.slice(-2) as [Vector3, Vector3];
        if ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 1e-9) break;
        kept.pop();
      }
      kept.push(point);
    }
    return kept.slice(0, -1);
  };
  const corners = [...side(sorted), ...side(sorted.reverse())];
  const outline = corners.flatMap((corner, i) => between(corner, corners[(i + 1) % corners.length]!));
  // Round parts have far more corners than it takes to find a cell's lowest point.
  let last: Vector3 | null = null;
  return outline.filter((point) => {
    if (last && point.distanceTo(last) < CELL_LENGTH / 4) return false;
    last = point;
    return true;
  });
}

/** Where the numbers for a cell are, counted from the middle of a bay. Negative if the strip does not reach that far. */
function texelAt(row: number, strip: DeepReadonly<Strip>, bay: Bay, from: number, route: Route | null): number {
  const cells = route ? route.points.length - 1 : cellCount(strip);
  let cell = (route ? Math.round(pointOn(route, bay.place, cellCount(strip))) : bay.place) + from;
  if (strip.joined && !route) cell = (cell + cells) % cells;
  return cell < 0 || cell >= cells ? -1 : (row * ROWS * MAX_CELLS + cell) * 4;
}

/**
 * How much room there is over every cell of land, frame by frame. Whatever stands on the land
 * ducks under the tools of the machines and springs up again behind them.
 */
export class Headroom {
  /**
   * One texel per cell and two rows per strip. The first is for the whole width of the strip:
   * x  metres from the bare strip to what hangs over it
   * y  metres since the middle of the last tool, for the cell's near end
   * z  how high that tool hangs when it rests
   * w  what a mallet has just given a start here: its slot, plus how many metres it is off the ground
   * The second is for a tool that is narrower, and leaves alone what stands beside it:
   * x  metres from the bare strip to the tool
   * y  world z of its middle
   * z  how far it reaches to the front and to the back of that
   * w  how high it hangs when it rests
   */
  readonly texture = new DataTexture(new Float32Array(MAX_CELLS * MAX_STRIPS * ROWS * 4), MAX_CELLS, MAX_STRIPS * ROWS, RGBAFormat, FloatType);
  readonly #data = this.texture.image.data as Float32Array;
  readonly #low = new Float32Array(REACH);
  readonly #narrow = new Float32Array(REACH);

  constructor() {
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
    this.#data.fill(PLENTY);
  }

  begin(): void {
    this.#data.fill(PLENTY);
  }

  /** `poses` holds where each part of the machine is in the world, and `route` where a scene has laid the strip. */
  add(row: number, strip: DeepReadonly<Strip>, bay: Bay, { still, moving, tool }: Underside, poses: readonly Matrix4[], route: Route | null = null): void {
    if (!tool) return;
    const low = this.#low;
    low.set(still);
    const lowNarrow = this.#narrow.fill(PLENTY);
    let [from, to] = [Infinity, -Infinity];
    const [x, y] = [bay.matrix.elements[12]!, bay.matrix.elements[13]!];
    const way = bay.hanging ? -1 : 1;
    for (const { part, outline, ball, narrow } of moving) {
      const pose = poses[part]!;
      const { center, radius } = placed.copy(ball).applyMatrix4(pose);
      // Nothing on the land reaches up to a part that is this high, which most are most of the time.
      if ((center.y - y) * way - radius > LAND_TOP) continue;
      const m = pose.elements;
      if (narrow) {
        const middle = m[2]! * narrow.middle.x + m[6]! * narrow.middle.y + m[10]! * narrow.middle.z + m[14]!;
        from = Math.min(from, middle - narrow.half);
        to = Math.max(to, middle + narrow.half);
      }
      for (let i = 0; i < outline.length; i += 3) {
        const px = outline[i]!, py = outline[i + 1]!, pz = outline[i + 2]!;
        const along = m[0]! * px + m[4]! * py + m[8]! * pz + m[12]! - x;
        const up = m[1]! * px + m[5]! * py + m[9]! * pz + m[13]! - y;
        lower(narrow ? lowNarrow : low, along * way, up * way);
      }
    }
    makeWay(low);
    makeWay(lowNarrow);

    for (let i = 0; i < REACH; i++) {
      const at = texelAt(row, strip, bay, i - MIDDLE, route);
      if (at < 0) continue;
      const beside = at + MAX_CELLS * 4;
      this.#data[at] = Math.min(this.#data[at]!, low[i]!);
      // Where the tools of two machines meet, the lower one counts.
      if (lowNarrow[i]! < this.#data[beside]!) {
        this.#data[beside] = lowNarrow[i]!;
        this.#data[beside + 1] = (from + to) / 2;
        this.#data[beside + 2] = (to - from) / 2;
        this.#data[beside + 3] = tool.narrowHeight;
      }
      // The middle of the tool's own cell is where the way back up begins.
      const since = (i - tool.cell - 0.5) * CELL_LENGTH;
      if (i < tool.cell || i > tool.cell + RECOVERY || since >= this.#data[at + 1]!) continue;
      this.#data[at + 1] = since;
      this.#data[at + 2] = tool.height;
    }
  }

  /** Something lies across the strip here, `x` metres past the middle of a bay and never higher than `height`. */
  under(row: number, strip: DeepReadonly<Strip>, bay: Bay, x: number, height: number, route: Route | null = null): void {
    const cell = Math.floor(x / CELL_LENGTH + 0.5);
    for (let beside = -2; beside <= 2; beside++) {
      const at = texelAt(row, strip, bay, cell + beside, route);
      if (at >= 0) this.#data[at] = Math.min(this.#data[at]!, height + Math.max(0, Math.abs(beside) - 1) * SLOPE);
    }
  }

  /** Lifts what stands on one slot off the ground, by less than a metre. It has moved on by `cells` since it was under the tool. */
  start(row: number, strip: DeepReadonly<Strip>, bay: Bay, slot: number, cells: number, height: number, route: Route | null = null): void {
    // Nobody but that slot looks at the number, so it may lie in every cell that its things may be over.
    for (let on = 0; on <= 1; on++) {
      const at = texelAt(row, strip, bay, Math.floor(cells) + on, route);
      if (at >= 0) this.#data[at + 3] = slot + height;
    }
  }

  end(): void {
    this.texture.needsUpdate = true;
  }
}
