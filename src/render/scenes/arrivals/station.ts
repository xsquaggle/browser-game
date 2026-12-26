/**
 * The next part of the station. It unfolds on the land wherever its section lies now, on a wheel or upside down in the
 * cellar as well, and the camera rides along with it.
 */
import { Matrix4, Vector3 } from 'three';
import { CELLS_PER_SECTION, CELL_LENGTH, TICKS_PER_SECOND, bayPlace, cellCount, pathSections, pieceStart, speedLimits } from '../../../sim/index.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import { CALL_HEIGHT, CALL_POWER } from '../../../techart/style/light-rig.ts';
import type { Lamp } from '../../../techart/style/light-rig.ts';
import type { CameraPose } from '../../camera/pose.ts';
import { frameAt } from '../../route.ts';
import type { Staging } from '../../staging.ts';
import { ease, mix, share } from '../ending/plan.ts';
import type { Props } from '../props.ts';
import type { Cue, SceneFrame } from '../scenes.ts';
import type { Way } from '../visit.ts';
import { Arrival } from './arrival.ts';

/** Seconds after it was bought. By then the camera is there. */
export const UNFOLDS = 1.2;
/** Half of its height, where the camera looks. The platform alone is flat. */
const MIDDLE = 1.55;
const FLAT = 0.6;
/**
 * Where the camera is, in metres from the station: back along the strip, up from the land, and to the front. `rides` if
 * it is over the strip itself and has come round the same bends, and `nears` is by how much it closes in.
 */
const VIEWS = {
  /** From the front, where nothing stands between. */
  front: { back: 1.4, up: 2.9, front: 12.5, fov: 28, rides: false, nears: 0.14 },
  /** Along the strip: behind the train, and in the cellar behind all that holds up the works. */
  along: { back: 6.6, up: 3, front: 2.6, fov: 40, rides: true, nears: 0.14 },
  /** The same from the other end. */
  ahead: { back: -6.6, up: 3, front: 2.6, fov: 40, rides: true, nears: 0.14 },
  /** Between the strip and the train, or the frames of the splicer, which carries the last wheel. */
  close: { back: 3, up: 2.2, front: 3.5, fov: 54, rides: false, nears: 0 },
  /** The same for the name board, which stands at the edge of the platform and faces whoever passes. */
  board: { back: 2.5, up: 1.35, front: 3.55, fov: 58, rides: false, nears: 0 },
  'board-ahead': { back: -1.3, up: 1.35, front: 3.55, fov: 58, rides: false, nears: 0 },
} as const;
/** The middle of the name board, in metres from that of the station. */
const BOARD = { along: -0.6, up: 0.95, z: 1.9 };
/** Half the length of a machine and a little more, in cells. */
const FRAME = CELLS_PER_SECTION / 2 + 0.5;
export type View = keyof typeof VIEWS;
/** The train stands in front of so many metres of the stage. */
const TRAIN = { from: 15, to: 41 };
/** The spokes of the Great Wheel stand in front of the last metres of the runs under the stage, and of the wheel between them. */
const SPOKES = 11;

/** The lamp that goes along: metres from the middle of the station, and how far its light reaches. */
const LAMP = 3.2;
const SPOT = 3.2;

const SECTION = CELLS_PER_SECTION * CELL_LENGTH;
const matrix = new Matrix4();
const at = new Vector3();
const ahead = new Vector3();
const up = new Vector3();

/** Where the middle of the station lies on the first strip, in cells from its start, at the moment on screen. */
export function stationAt({ strips, tick }: ReadonlyState, now: number): number | null {
  const strip = strips[0]!;
  const first = strip.land.station.findIndex((parts) => parts !== 0);
  if (first < 0) return null;
  const cells = cellCount(strip);
  const place = strip.steps + strip.phase - strip.moved * (tick - now) - first - (CELLS_PER_SECTION / 2 - 1);
  return ((place % cells) + cells) % cells;
}

/** Seconds of the shot, from the purchase until the camera goes back. */
export const STAYS = 4.4;
/** After it, or after the station has come out from behind the train or the spokes, the light stays on it for so many more, and never longer than this. */
const SHOWN = 2.5;
const LONGEST = 60;

/** From where to look at it, given where it will ride until the camera goes back. Null if it cannot be seen from anywhere. */
export function viewOf(state: ReadonlyState, now: number): View | null {
  const { path, moved } = state.strips[0]!;
  const cells = pathSections(path) * CELLS_PER_SECTION;
  const place = stationAt(state, now)!;
  const usual = moved * STAYS * TICKS_PER_SECOND;
  // After Stop the belt gathers speed for two of these seconds.
  const goes = state.arrival === 'stopping' ? mix(usual, (speedLimits(state).fastest * CELLS_PER_SECTION * STAYS) / 60, 0.8) : usual;
  /** Metres from the beginning of a run to the station when it stands there, and from there to the end of the run. */
  const past = (id: string) => (((place + goes * 0.6) % cells) - pieceStart(path, id)!) * CELL_LENGTH;
  const left = (id: string) => path.pieces.find((piece) => piece.id === id)!.sections * SECTION - past(id);
  const spokes = left('floor') - goes * 0.2 * CELL_LENGTH < SPOKES && past('ceiling') - goes * 0.2 * CELL_LENGTH < SPOKES;
  if (spokes && past('inner-wheel') > 0 && past('ceiling') - goes * 0.6 * CELL_LENGTH < -SECTION / 2) return null;
  const hidden = past('stage') + goes * 0.4 * CELL_LENGTH > TRAIN.from && past('stage') - goes * 0.35 * CELL_LENGTH < TRAIN.to;
  if (!hidden && !spokes && past('return') < 1.5 * SECTION) return 'front';
  // Whoever rides over the strip must not ride through a machine.
  const isClear = (view: View) => {
    const { back, nears } = VIEWS[view];
    const from = place - back / CELL_LENGTH;
    const to = place + goes - (back * (1 - nears)) / CELL_LENGTH;
    return state.machines.every(({ strip, run, bay }) => {
      const at = strip === state.strips[0]!.id ? bayPlace(path, run, bay) : null;
      return at === null || to < at - FRAME || from > at + FRAME;
    });
  };
  // The name board is only a line from the end of the platform.
  const near: View[] = state.stationParts === 2 && !spokes ? ['board', 'board-ahead', 'ahead'] : left('return') < 1.5 * SECTION ? ['close'] : ['along', 'ahead'];
  return near.find(isClear) ?? (spokes ? null : 'front');
}

/** What the camera sees of the station at a place, `t` seconds into the shot. */
export function lookAt({ strips, stationParts }: ReadonlyState, place: number, view: View, t: number, pose: CameraPose): void {
  const { path } = strips[0]!;
  const { back, up: over, front, fov, rides, nears } = VIEWS[view];
  const nearer = 1 - nears * ease(share(t, 0, STAYS));
  const turn = (at: number) => {
    frameAt(path, at, matrix);
    ahead.setFromMatrixColumn(matrix, 0);
    up.setFromMatrixColumn(matrix, 1);
  };
  turn(place);
  pose.target.setFromMatrixPosition(matrix).addScaledVector(up, stationParts === 1 ? FLAT : MIDDLE);
  if (stationParts === 2 && view !== 'front') pose.target.addScaledVector(up, BOARD.up - MIDDLE).addScaledVector(ahead, BOARD.along).setZ(BOARD.z);
  const cells = pathSections(path) * CELLS_PER_SECTION;
  if (rides) turn((place - (back * nearer) / CELL_LENGTH + cells) % cells);
  pose.eye.setFromMatrixPosition(matrix).addScaledVector(up, over * nearer);
  if (!rides) pose.eye.addScaledVector(ahead, -back * nearer);
  pose.eye.z += front * nearer;
  pose.fov = fov;
  pose.shift.x = pose.shift.y = 0;
}

/**
 * The lamp that goes along with the station, over the land wherever that is by then. Behind it stands the white cone
 * that calls the player to a bay, as far as `cone` says. Round the wheels it leans with the land.
 */
export function lampsOn({ strips }: ReadonlyState, place: number, power: number, cone: number): Lamp[] {
  frameAt(strips[0]!.path, place, matrix);
  up.setFromMatrixColumn(matrix, 1);
  at.setFromMatrixPosition(matrix);
  const hanging = up.y < 0;
  const over = hanging ? -1 : 1;
  const lamps: Lamp[] = [];
  if (cone > 0) {
    // Counted from whichever way it points where the land lies flat, so that it lights that land there.
    const leans = Math.atan2(-up.x * over, up.y * over);
    const top = { x: at.x + up.x * CALL_HEIGHT, y: at.y + up.y * CALL_HEIGHT };
    lamps.push({ ...top, z: 0, power: CALL_POWER * cone, up: hanging, calls: true, ...(Math.abs(leans) > 0.02 && { leans }) });
  }
  const { x, y } = at.addScaledVector(up, MIDDLE);
  if (power > 0) lamps.push({ x, y: y + over * LAMP, z: 0, power, up: hanging, follows: true, pool: { x, y, z: 0.4, radius: SPOT } });
  return lamps;
}

/** Seconds until the station has come out from behind the train or the spokes, if the strip goes on as it does now. */
export function untilOut({ strips }: ReadonlyState, place: number): number {
  const { path, moved } = strips[0]!;
  const metres = (id: string, from: number) => pieceStart(path, id)! + from / CELL_LENGTH;
  const floor = path.pieces.find(({ id }) => id === 'floor');
  const hidden = [[metres('stage', TRAIN.from), metres('stage', TRAIN.to)]];
  if (floor) hidden.push([metres('floor', floor.sections * SECTION - SPOKES), metres('ceiling', SPOKES)]);
  const out = hidden.find(([from, to]) => place > from! && place < to!)?.[1] ?? place;
  return moved > 0 ? (out - place) / moved / TICKS_PER_SECOND : 0;
}

export class StationArrival extends Arrival {
  readonly cues: readonly Cue[] = [{ at: UNFOLDS, name: 'station-part' }];
  protected seconds = STAYS + SHOWN;
  protected override readonly stays = STAYS;
  #view: View | null = null;

  protected count(state: ReadonlyState): number {
    return state.stationParts;
  }

  /** Through the train or the works there is only a cut. */
  protected override way({ state, now }: SceneFrame): Way {
    this.#view = viewOf(state, now);
    this.seconds = Math.max(this.#view ? STAYS : 0, Math.min(LONGEST, untilOut(state, stationAt(state, now)!))) + SHOWN;
    return this.#view === null ? 'none' : this.#view === 'front' ? 'glide' : 'cut';
  }

  protected look({ state, now }: SceneFrame, t: number, pose: CameraPose): void {
    if (this.#view) lookAt(state, stationAt(state, now)!, this.#view, t, pose);
  }

  protected stage({ state, now, calm }: SceneFrame, t: number, _props: Props): Staging {
    const power = share(t, 0.1, 0.7) * (1 - share(t, this.seconds - 0.5, this.seconds));
    // Back where the player was, or never away from there, the cone shows where the station is.
    const cone = power * (calm || this.#view === null ? 1 : share(t, STAYS, STAYS + 0.3));
    return { stationIn: UNFOLDS, lamps: lampsOn(state, stationAt(state, now)!, power, cone) };
  }
}
