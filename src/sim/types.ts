/**
 * The shape of the simulation as everyone else sees it: state, commands, events.
 * Rendering, interface and audio code may read these types and nothing deeper.
 */

/** Simulation ticks per second of game time. */
export const TICKS_PER_SECOND = 20;

/** Raise this whenever SimState changes shape, and add a migration in save.ts. */
export const STATE_VERSION = 1;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Quarter turns around the vertical axis. */
export type Turns = 0 | 1 | 2 | 3;

/** PLACEHOLDER fields. The simulation owner reshapes these to fit the design. */
export interface Machine {
  id: number;
  kind: string;
  position: Vec3;
  turns: Turns;
  /** Ticks into the current work cycle. */
  progress: number;
}

/** PLACEHOLDER fields. */
export interface Item {
  id: number;
  kind: string;
  position: Vec3;
  /** Position one tick ago, so the renderer can interpolate between ticks. */
  previous: Vec3;
  /** Ticks since the item was made. */
  age: number;
  turns: Turns;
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
  machines: Machine[];
  items: Item[];
  /** Items delivered, by kind. */
  delivered: Record<string, number>;
}

/** The only way to change the state from outside. */
export type Command =
  | { type: 'place'; kind: string; position: Vec3; turns: Turns }
  | { type: 'remove'; machineId: number };

export type CommandResult = { ok: true } | { ok: false; reason: string };

/** Things that happened, for effects, sound and interface. Never saved. */
export type SimEvent =
  | { type: 'machine-placed'; machineId: number; kind: string; position: Vec3 }
  | { type: 'machine-removed'; machineId: number; kind: string; position: Vec3 }
  | { type: 'item-made'; itemId: number; machineId: number; kind: string }
  | { type: 'item-delivered'; itemId: number; kind: string; position: Vec3 };

export type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

export type ReadonlyState = DeepReadonly<SimState>;
