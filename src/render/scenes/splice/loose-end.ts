/**
 * The way that the strip takes while it becomes a loop. Its end has hung down into the Pit since the
 * game began. Now it runs out along the return run, round the last wheel and up to the beginning, and
 * what lay in the Pit follows, until the strip lies tight around the Great Wheel.
 *
 * The strip is as long as the loop from the first moment on. What there is no room for lies in the Pit.
 */
import { CELLS_PER_SECTION, CELL_LENGTH } from '../../../sim/index.ts';
import type { DeepReadonly, PathPoint, StripPath } from '../../../sim/index.ts';
import { pointsOf } from '../../route.ts';
import type { Route } from '../../route.ts';
import { ASIDE } from './plan.ts';

/** How deep under the cellar floor the strip turns round in the Pit, and how wide it does. */
const DEPTH = 1.2;
const TURN = 2.2;
const STEPS = 120;

/** A line of points, and how far along it each of them is. */
interface Line {
  points: PathPoint[];
  lengths: number[];
}

type Corner = readonly [x: number, y: number];

export class LooseEnd {
  /** Where the end is at first, in metres before the lowest point of the Great Wheel, along the way out of the Pit. */
  readonly from: number;
  readonly #still: PathPoint[];
  /** From the wheel's foremost point down into the Pit, and from there up to the return run. */
  readonly #down: Line;
  readonly #up: Line;
  /** The middle of the last wheel's place, and its radius. */
  readonly #wheel: { x: number; y: number; radius: number };
  readonly #cells: number;
  /** The strip leaves the wheel here, and joins the return run there. */
  readonly #off: PathPoint;
  readonly #on: PathPoint;
  readonly #free: number;

  /** `floor` is the height of the cellar floor. */
  constructor(path: DeepReadonly<StripPath>, floor: number) {
    const points = pointsOf(path);
    this.#cells = points.length - 1;
    const aside = ASIDE / CELL_LENGTH;
    const start = (id: string) => {
      let place = 0;
      for (const piece of path.pieces) {
        if (piece.id === id) return place;
        place += piece.sections * CELLS_PER_SECTION;
      }
      throw new Error(`The loop has no piece called "${id}"`);
    };
    const wheel = path.pieces.find(({ id }) => id === 'great-wheel')!.sections * CELLS_PER_SECTION;
    const off = start('great-wheel') + wheel / 2;
    this.#off = points[off]!;
    this.#on = points[start('return')]!;
    // The angle has come full circle where the loop closes.
    const before = points.slice(this.#cells - aside, this.#cells).map((point) => ({ ...point, angle: 0 }));
    this.#still = [...before, ...points.slice(0, off + 1)];
    this.#free = (this.#cells - off - aside) * CELL_LENGTH;
    const [low, high] = [points[start('tail-wheel')]!, points[start('tail-back')]!];
    this.#wheel = { x: low.x, y: (low.y + high.y) / 2, radius: (high.y - low.y) / 2 };

    const { x, y } = this.#off;
    const deep = floor - DEPTH;
    this.#down = bend([x, y], [x, y - 6], [x - 0.1, deep + 6], [x - TURN / 2, deep], -Math.PI / 2, -Math.PI);
    this.#up = bend([x - TURN / 2, deep], [x - TURN * 1.6, deep], [this.#on.x + 6.5, this.#on.y], [this.#on.x, this.#on.y], -Math.PI, -Math.PI);
    this.from = -end(this.#up);
  }

  /** The strip's way when its end has run `ran` metres, and the last wheel is still `behind` its place. Once the ends have `met`, it is one. */
  route(ran: number, behind: number, met = false): Route {
    const [down, up] = [end(this.#down), end(this.#up)];
    const left = this.#free - Math.max(ran, 0);
    const points = [...this.#still];
    // Once nothing is left in the Pit, the strip is lifted out of it until it lies on the wheel.
    const tight = left < down + up ? this.#lifted(left) : null;
    for (let cell = this.#still.length; cell <= this.#cells; cell++) {
      const past = (cell - this.#still.length + 1) * CELL_LENGTH;
      const at = ran - (this.#cells - cell) * CELL_LENGTH;
      if (at >= 0) points.push(this.#onRails(at, behind));
      else if (tight) points.push(on(tight, (past / left) * end(tight)));
      else if (past <= down) points.push(on(this.#down, past));
      else points.push(on(this.#up, up + at));
    }
    return { points, start: 0, shift: 0, closed: met };
  }

  /** So many metres from the lowest point of the Great Wheel: along the rails, round the last wheel, and to the right again. */
  #onRails(at: number, behind: number): PathPoint {
    const { x, y } = this.#on;
    const wheel = this.#wheel;
    const run = x - wheel.x + behind;
    if (at <= run) return { x: x - at, y, angle: -Math.PI };
    const turned = (at - run) / wheel.radius;
    if (turned < Math.PI) {
      const angle = -Math.PI - turned;
      return { x: wheel.x - behind - wheel.radius * Math.sin(turned), y: wheel.y - wheel.radius * Math.cos(turned), angle };
    }
    return { x: wheel.x - behind + (turned - Math.PI) * wheel.radius, y: wheel.y + wheel.radius, angle: -2 * Math.PI };
  }

  /** From the wheel to the return run in a curve that is `long` metres: the wheel's own rim, or one that sags. */
  #lifted(long: number): Line {
    const { x, y } = this.#off;
    const radius = y - this.#on.y;
    const handle = radius * 0.5523;
    let [taut, slack] = [0, 30];
    let line = this.#down;
    for (let i = 0; i < 14; i++) {
      const sag = (taut + slack) / 2;
      line = bend([x, y], [x, y - handle - sag], [this.#on.x + handle + sag * 0.12, this.#on.y - sag * 0.25], [this.#on.x, this.#on.y], -Math.PI / 2, -Math.PI);
      if (end(line) > long) slack = sag;
      else taut = sag;
    }
    return line;
  }
}


const end = ({ lengths }: Line): number => lengths[lengths.length - 1]!;

/** A curve with four corners. `first` and `last` are its angles at both ends, so that it turns the right way round. */
function bend(a: Corner, b: Corner, c: Corner, d: Corner, first: number, last: number): Line {
  const points: PathPoint[] = [];
  const lengths: number[] = [];
  let [angle, length] = [first, 0];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS, u = 1 - t;
    const at = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
    const way = (k: 0 | 1) => u * u * (b[k] - a[k]) + 2 * u * t * (c[k] - b[k]) + t * t * (d[k] - c[k]);
    const [x, y] = [at(0), at(1)];
    const heading = i === 0 ? first : i === STEPS ? last : Math.atan2(way(1), way(0));
    // The next one never differs by half a turn.
    angle = heading + Math.round((angle - heading) / (2 * Math.PI)) * 2 * Math.PI;
    const before = points[i - 1];
    if (before) length += Math.hypot(x - before.x, y - before.y);
    points.push({ x, y, angle });
    lengths.push(length);
  }
  return { points, lengths };
}

/** The point so many metres along a line. Before it and after it, that is its end. */
function on({ points, lengths }: Line, length: number): PathPoint {
  let i = 0;
  while (i < points.length - 2 && lengths[i + 1]! < length) i++;
  const [a, b] = [points[i]!, points[i + 1]!];
  const u = Math.max(0, Math.min(1, (length - lengths[i]!) / (lengths[i + 1]! - lengths[i]!)));
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, angle: a.angle + (b.angle - a.angle) * u };
}
