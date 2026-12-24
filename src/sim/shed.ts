/**
 * The paths that the two strips take through the shed at each point of the game, which bays
 * hold machines, and where things land that fall. "The shed" in docs/game-bible.md.
 */
import { MAX_SLACK, tuning } from './numbers.ts';
import { bayPlace, headsRight, pathSections, pieceStart, turningPlaces } from './path.ts';
import type { PathPiece, StripPath } from './path.ts';
import { cellCount } from './strip.ts';
import { CELLS_PER_SECTION, CELL_LENGTH } from './types.ts';
import type { DeepReadonly, Strip } from './types.ts';

const { baysPerRun, stageBaysBeforeWindow, windowBay, smallWheelSections, innerWheelSections, greatWheelSections } =
  tuning.shed;

/** The left end of the stage, in metres. All runs lie above one another. */
const STAGE = { x: (-baysPerRun * CELLS_PER_SECTION * CELL_LENGTH) / 2, y: 26 };
/** The mountains run this far behind the main strip. */
const MOUNTAINS_Z = -8;
/** Sections that the strip hangs straight down into the Pit, before the splice. */
const DROP_SECTIONS = 4;

/** The names of the strips. */
export const MAIN = 'near';
export const MOUNTAINS = 'far';

/** Height between the runs that a half turn round a wheel of this length joins. */
const drop = (sections: number) => (2 * sections * CELLS_PER_SECTION * CELL_LENGTH) / Math.PI;
const FLOOR_Y = STAGE.y - drop(smallWheelSections) - drop(innerWheelSections);

const run = (id: string): PathPiece => ({ id, kind: 'run', sections: baysPerRun });
const wheel = (id: string, sections: number, turn: number): PathPiece => ({ id, kind: 'wheel', sections, turn });

const undercroft = [
  run('floor'),
  wheel('inner-wheel', innerWheelSections, 180),
  run('ceiling'),
  wheel('upper-wheel', smallWheelSections, -180),
];
const intoPit: PathPiece[] = [
  wheel('great-wheel', greatWheelSections / 2, -90),
  { id: 'drop', kind: 'run', sections: DROP_SECTIONS },
];

/** Before the splice: off the roll, past the window and down into the Pit. */
export function openPath(undercroftOpen: boolean): StripPath {
  if (!undercroftOpen) return { ...STAGE, z: 0, pieces: [run('stage'), ...intoPit] };
  return { x: STAGE.x, y: FLOOR_Y, z: 0, pieces: [...undercroft, run('stage'), ...intoPit] };
}

/** After the splice. The tension wheel lets in `slack` sections by moving out by half of each. */
export function loopPath(slack: number): StripPath {
  const slide = (id: string): PathPiece[] => (slack > 0 ? [{ id, kind: 'run', sections: slack / 2 }] : []);
  return {
    x: STAGE.x,
    y: FLOOR_Y,
    z: 0,
    pieces: [
      ...undercroft,
      run('stage'),
      wheel('great-wheel', greatWheelSections, -180),
      run('return'),
      ...slide('slack-out'),
      wheel('tension-wheel', smallWheelSections, -180),
      ...slide('slack-back'),
    ],
  };
}

export function mountainPath(): StripPath {
  const pieces = [
    run('stage'),
    wheel('great-wheel', greatWheelSections, -180),
    run('return'),
    wheel('left-wheel', greatWheelSections, -180),
  ];
  return { ...STAGE, z: MOUNTAINS_Z, pieces };
}

/** Every path that a strip can lie on. */
export function pathsOf(id: string, joined: boolean): StripPath[] {
  if (id === MOUNTAINS) return joined ? [mountainPath()] : [];
  if (id !== MAIN) return [];
  if (!joined) return [openPath(false), openPath(true)];
  return Array.from({ length: MAX_SLACK + 1 }, (_, slack) => loopPath(slack));
}

export function slackOf(path: DeepReadonly<StripPath>): number {
  return 2 * (path.pieces.find((piece) => piece.id === 'slack-out')?.sections ?? 0);
}

/** Where a thing ends up that falls from somewhere: a place on the land, a bay of the net, or the Pit. */
export type Landing = { onto: 'land' | 'net' | 'pit'; at: number };

/** What the rules need to know about a path. Worked out once for each. */
export interface Shed {
  /** The place at which passengers judge a section, once its last cell has arrived there. */
  window: number;
  /** Places at which the strip turns over, and where things land that come loose there. */
  turns: readonly { place: number; landing: Landing }[];
  /** The place at which grass wears, once a lap, on a loop. */
  wears: number | null;
}

const sheds = new WeakMap<DeepReadonly<StripPath>, Shed>();

export function shedOf(strip: DeepReadonly<Strip>): Shed {
  const { path } = strip;
  let shed = sheds.get(path);
  if (!shed) {
    shed = {
      window: bayPlace(path, 'stage', windowBay - 1)!,
      turns: turningPlaces(path).map((place) => ({ place, landing: turnLanding(path, place) })),
      wears: pieceStart(path, 'return'),
    };
    sheds.set(path, shed);
  }
  return shed;
}

/** Things that come loose on a wheel at the right-hand end drop onto the last bay beneath it. */
function turnLanding(path: DeepReadonly<StripPath>, place: number): Landing {
  const floor = bayPlace(path, 'floor', baysPerRun - 1);
  if (floor !== null && place < pieceStart(path, 'ceiling')!) return { onto: 'land', at: floor };
  if (pieceStart(path, 'return') === null) return { onto: 'pit', at: 0 };
  return { onto: 'net', at: baysPerRun - 1 };
}

/** Where a thing lands that is shaken off under a machine. */
export function shakenLanding(path: DeepReadonly<StripPath>, runId: string, bay: number): Landing {
  // Straight down lies the cell before the middle one, because the floor runs the other way.
  if (runId === 'ceiling') return { onto: 'land', at: bayPlace(path, 'floor', bay)! - 1 };
  return { onto: 'net', at: bay };
}

/** Why a machine could never stand there, or null if it could. */
export function bayFault(path: DeepReadonly<StripPath>, runId: string, bay: number): 'no-such-bay' | 'train' | null {
  if (!['stage', 'floor', 'ceiling', 'return'].includes(runId) || bayPlace(path, runId, bay) === null) return 'no-such-bay';
  return runId === 'stage' && bay >= stageBaysBeforeWindow ? 'train' : null;
}

/** Whether the land lies upright on a run. If not, it hangs. */
export const isUpright = headsRight;

export function emptyNets(): Strip['nets'] {
  const net = () => new Array<number>(baysPerRun).fill(0);
  return { tree: net(), house: net(), sheep: net() };
}

/** How far the main strip has moved since the start of the run, in cells. */
export function cellsTravelled(main: DeepReadonly<Strip>): number {
  // The count of steps starts at the length of the open strip, and grew by the same when the Undercroft opened.
  return main.steps - (main.joined ? pathSections(openPath(true)) * CELLS_PER_SECTION : cellCount(main));
}

/** Whole laps that a loop has made since its `steps` were at `since`. */
export function lapsSince(strip: DeepReadonly<Strip>, since: number): number {
  return Math.floor((strip.steps - since) / cellCount(strip));
}

