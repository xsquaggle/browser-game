/**
 * The shape of the simulation as everyone else sees it: state, commands, events.
 * docs/technical.md explains how the strip of land works.
 */
import type { StripPath } from './path.ts';

/** Simulation ticks per second of game time. */
export const TICKS_PER_SECOND = 20;

/**
 * Raise this whenever SimState changes shape, or an old state would misbehave under new
 * rules. A test fails if the shape changes and this does not. Until the game is released,
 * an old save may simply be refused. After that, add a migration in save.ts.
 */
export const STATE_VERSION = 2;

/** Length of one cell of land in metres. A cell is the smallest piece that can differ. */
export const CELL_LENGTH = 0.5;
/** A section is the unit of bays, machine patterns and what passengers judge. */
export const CELLS_PER_SECTION = 8;
export const MAX_SECTIONS = 200;
export const MAX_STRIPS = 4;
/** Pegs on every machine. Each switches it on or off for one section in this many. */
export const PEGS = 8;

/**
 * What each cell remembers, as whole numbers from zero up. Zero always means bare.
 * PLACEHOLDER list, agreed with game design. The simulation owner settles it.
 */
export const LAND_FIELDS = [
  /** Picks among looks, so that cells with the same contents do not look the same. */
  'seed',
  /** Shape of the ground, 0 flat to 100 highest. */
  'ground',
  'grass',
  'snow',
  /** What stands on the cell. Three separate slots, each with the tick at which it sets. */
  'tree',
  'treeSetAt',
  'house',
  'houseSetAt',
  'sheep',
  'sheepSetAt',
] as const;
export type LandField = (typeof LAND_FIELDS)[number];

/** One list per field, all as long as the strip has cells, indexed by slot. */
export type Land = Record<LandField, number[]>;

/** One belt of land. Use the functions in strip.ts and do not index `land` by hand. */
export interface Strip {
  id: string;
  path: StripPath;
  land: Land;
  /** Whole cells moved since the start. Never reset, not even by the splice. */
  steps: number;
  /** Fraction of a cell moved since the last step, 0 up to 1. */
  phase: number;
  /** Cells moved during the last tick, so that the renderer can draw between ticks. */
  moved: number;
  /** Cells per second. */
  speed: number;
  /** False: an open line fed from the roll. True: spliced into a loop. */
  joined: boolean;
  /** Cells of bare ground left on the roll. */
  roll: number;
}

/** PLACEHOLDER fields apart from its place and pegs. */
export interface Machine {
  id: number;
  kind: string;
  strip: string;
  /** Id of the run it stands on, and which bay of that run, from 0. */
  run: string;
  bay: number;
  /** PEGS of them. Whether it works on the sections that carry each number, see pegAt(). */
  pegs: boolean[];
  /** 0 to 1. The machine can act once it is 1. */
  charge: number;
  /** Tick of its last strike, or 0. */
  struckAt: number;
}

/**
 * Everything the simulation knows. Plain JSON data only: no classes, functions,
 * Maps, undefined, NaN or Infinity, because a save is this object written out.
 */
export interface SimState {
  tick: number;
  /** State of the random number generator. Use nextRandom(), never Math.random(). */
  random: number;
  nextId: number;
  strips: Strip[];
  machines: Machine[];
}

/** The only way to change the state from outside. */
export type Command =
  | { type: 'place'; kind: string; strip: string; run: string; bay: number }
  /** Keeps the machine as it is and only changes where it stands. */
  | { type: 'move'; machineId: number; strip: string; run: string; bay: number }
  | { type: 'remove'; machineId: number }
  /** All of the machine's pegs at once. */
  | { type: 'set-pegs'; machineId: number; pegs: readonly boolean[] }
  /** The player was gone for this many whole seconds: closed the game, or hid its tab. */
  | { type: 'time-away'; seconds: number }
  /** PLACEHOLDER commands, so that tools can reach every state of a strip. */
  | { type: 'set-speed'; strip: string; speed: number }
  | { type: 'splice'; strip: string }
  | { type: 'cut'; strip: string };

export type CommandResult = { ok: true } | { ok: false; reason: string };

/** A cell has just arrived under a machine. One per machine per step of its strip. */
export interface MachineBeat {
  type: 'machine-beat';
  /** `busy`: it was still charging, and the cell goes by untouched. `off`: a peg says so. */
  outcome: 'struck' | 'busy' | 'off';
  machineId: number;
  kind: string;
  strip: string;
  run: string;
  bay: number;
  /** Where on the strip, in cells from its start. */
  place: number;
  /** The strip's `steps` at that moment. The cell's own running number is step - place. */
  step: number;
}

/** Things that happened, for effects, sound and interface. Never saved. */
export type SimEvent =
  | { type: 'machine-placed'; machineId: number; kind: string }
  | { type: 'machine-moved'; machineId: number; kind: string }
  | { type: 'machine-removed'; machineId: number; kind: string }
  | { type: 'pegs-set'; machineId: number; kind: string }
  | MachineBeat
  | { type: 'roll-empty'; strip: string }
  | { type: 'spliced'; strip: string }
  | { type: 'cut'; strip: string };

export type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

export type ReadonlyState = DeepReadonly<SimState>;
