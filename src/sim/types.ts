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
export const STATE_VERSION = 11;

/** Length of one cell of land in metres. A cell is the smallest piece that can differ. */
export const CELL_LENGTH = 0.5;
/** A section is the unit of bays, machine patterns and what passengers judge. */
export const CELLS_PER_SECTION = 8;
export const MAX_SECTIONS = 200;
export const MAX_STRIPS = 4;
/** Pegs on every machine. Each switches it on or off for one section in this many. */
export const PEGS = 8;

/** What each cell remembers, as whole numbers from zero up. Zero always means bare. */
export const LAND_FIELDS = [
  /** Picks among looks, so that cells with the same contents do not look the same. */
  'seed',
  /** Shape of the ground, 0 flat to 100 highest. Anything above 0 is a hill to passengers. */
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
  /** Torn soil where a thing had not set and fell off: 1 for a tree, 2 for a house, 3 for a sheep. Only looks. */
  'torn',
  /** The number of parts built, on the one section that carries the station. */
  'station',
] as const;
export type LandField = (typeof LAND_FIELDS)[number];

/** One list per field, all as long as the strip has cells, indexed by slot. */
export type Land = Record<LandField, number[]>;

/** What can stand on the land, fall off it and be caught in a net. */
export const THINGS = ['tree', 'house', 'sheep'] as const;
export type Thing = (typeof THINGS)[number];

/**
 * What passengers make of a section: `bare`, `muddle`, `station`, or the manifest id of a scene,
 * with `+snow` after it when snow lies on it. Empty for a section they have not seen.
 */
export type Sight = string;

/** One belt of land. Use the functions in strip.ts and do not index `land` by hand. */
export interface Strip {
  id: string;
  path: StripPath;
  land: Land;
  /** Whole cells moved since the start, and so the running number of the cell at place 0. */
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
  /** How passengers saw each section when it last passed the window. */
  seenLast: Sight[];
  /** The last two sections to pass the window, latest first. */
  passed: Sight[];
  /** Fare per passenger for the section now at the window, repeats marked down. */
  fare: number;
  /** Things lying in the net under each bay of the return run, counted like bays. */
  nets: Record<Thing, number[]>;
}

/** What a feeler lets its machine work on: cells with nothing on them, cells with something, hills, or flat ground. */
export const FEELS = ['clear', 'taken', 'hill', 'flat'] as const;
export type Feel = (typeof FEELS)[number];

export interface Machine {
  id: number;
  /** Its id in the manifest. */
  kind: string;
  strip: string;
  /** Id of the run it stands on, and which bay of that run, from 0 at the left end of the shed. */
  run: string;
  bay: number;
  /** It came with the game and was not bought, so it counts for no price and pays nothing back. */
  given: boolean;
  /** Manifest id of the one fitting it carries. */
  fitting: string | null;
  /** How its feeler is set. Kept while it carries another fitting, and then without effect. */
  feels: Feel;
  /** PEGS of them. Whether it works on the sections that carry each number, see pegAt(). */
  pegs: boolean[];
  /** Cells it could work on right now. It strikes from 1 on and saves up a few when idle. */
  charge: number;
  /** Cells of work that hoists may bring it right now. This fills up at the machine's own pace. */
  lift: number;
  /** Tick of its last strike, or 0. */
  struckAt: number;
}

/** The runs of the main strip. A shaft along each drives the machines there, slow or fast. */
export const SHAFT_RUNS = ['stage', 'ceiling', 'floor', 'return'] as const;
export type ShaftRun = (typeof SHAFT_RUNS)[number];

export interface Shaft {
  /** How the player has set it. */
  setFast: boolean;
  /** How it turns. It follows the setting when the next section begins to pass the machines. */
  fast: boolean;
}

/** Everything bought in steps. Each number is an index into the levels in the manifest. */
export const UPGRADES = ['carriage', 'boiler', 'gearing', 'shafts'] as const;
export type Upgrade = (typeof UPGRADES)[number];

/**
 * How far the last journey has got. `running`: the belt runs. `stopping`: it runs on until the
 * station is close enough. `braking`: it slows down for the station. `letting-go`: the player has let
 * go in time, and the last bit goes quicker. `arrived`: the belt stands, with the station at the
 * window. `cut`: the strip is cut, and the train leaves. Nothing moves in the last two.
 */
export const ARRIVALS = ['running', 'stopping', 'braking', 'letting-go', 'arrived', 'cut'] as const;
export type Arrival = (typeof ARRIVALS)[number];

/** A country that a train has crossed, for the map. */
export interface Country {
  /** One character per cell, beginning at the station. Read it with readCountry() or countrySights(). */
  land: string;
  /** How far the belt moved during that run, in cells. */
  cells: number;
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
  /** The main strip first, then the mountains once they have arrived. */
  strips: Strip[];
  machines: Machine[];
  /** Fares in hand. Has fractions. Show it rounded down. */
  money: number;
  /** Manifest ids of what has been unlocked: machines, runs, pegs, the splice. */
  unlocked: string[];
  levels: Record<Upgrade, number>;
  shafts: Record<ShaftRun, Shaft>;
  /** The main strip's `steps` at the splice, from which laps are counted. 0 before it. */
  splicedAt: number;
  /** The bay of the return run at the middle of the night carriage. Null before it hangs there. */
  night: number | null;
  /** The last section that its passengers have seen. Empty before the first. */
  nightPassed: Sight;
  /** Parts of the station that stand. */
  stationParts: number;
  arrival: Arrival;
  /** Tick at which that began. */
  arrivalSince: number;
  /** Every run that has been finished, oldest first. */
  countries: Country[];
  /** Keepsakes brought along from earlier runs, and those to choose from at the end of this one. */
  keepsakes: string[];
  offered: string[];
  /** Sections per minute at which the belt runs, by crank or by locomotive. */
  regulator: number;
  /** Whether the locomotive turns the belt. Until then it takes the crank. */
  locomotive: boolean;
  /** Cells still to come from turns of the crank. */
  cranked: number;
  /** Scenes that passengers have seen at least once, in that order. */
  postcards: Sight[];
  /** Fares paid in each of the last seconds, in a ring, for the rate that time away pays. */
  recentFares: number[];
}

/** Where a machine stands. */
export interface Spot {
  strip: string;
  run: string;
  bay: number;
}

/** The only way to change the state from outside. */
export type Command =
  /** Buys a machine and puts it there. */
  | ({ type: 'place'; kind: string } & Spot)
  /** Keeps the machine as it is and only changes where it stands. A machine already there swaps with it. */
  | ({ type: 'move'; machineId: number } & Spot)
  /** Scraps it, and pays back what the last one of its kind cost. */
  | { type: 'remove'; machineId: number }
  /** All of the machine's pegs at once. */
  | { type: 'set-pegs'; machineId: number; pegs: readonly boolean[] }
  /** Buys a fitting for one machine. What it carried before pays back its price, and null only takes that off. */
  | { type: 'fit'; machineId: number; id: string | null }
  /** Sets the feeler of a machine that carries one. Free. */
  | { type: 'set-feeler'; machineId: number; feels: Feel }
  /** Sets the shaft of a run to fast or slow. Free, for as many runs as the upgrade `shafts` allows. */
  | { type: 'set-shaft'; run: string; fast: boolean }
  /** Moves the night carriage, for free. The bay is the one at its middle. */
  | { type: 'hang-night'; bay: number }
  /** One turn of the hand crank. */
  | { type: 'crank' }
  | { type: 'set-speed'; sectionsPerMinute: number }
  /** The next unlock in order, by its manifest id. */
  | { type: 'unlock'; id: string }
  | { type: 'upgrade'; id: string }
  | { type: 'splice' }
  | { type: 'build-station-part' }
  /** The Stop notch of the regulator. */
  | { type: 'stop' }
  /** Lets go of it. Near the station that ends the braking, and before that it calls it off. */
  | { type: 'let-go' }
  /** Cuts the strip, once the train stands at the station. */
  | { type: 'cut' }
  /** Begins the next run with one of the keepsakes on offer. Null once there are none left. */
  | { type: 'next-run'; keepsake: string | null }
  /** Gives this run up and starts it over. Everything from finished runs stays. */
  | { type: 'begin-again' }
  /** The player was gone for this many whole seconds: closed the game, or hid its tab. */
  | { type: 'time-away'; seconds: number };

/** Why a command was refused, for the interface to put into words. */
export type Refusal =
  /** Not unlocked, or not possible yet. */
  | 'locked'
  | 'money'
  | 'steam'
  /** As many runs are fast already as may be. */
  | 'shafts'
  /** Another machine stands there. */
  | 'taken'
  | 'no-such-bay'
  /** The train stands in front of this part of the stage. */
  | 'train'
  /** This kind of machine cannot work on land that lies, or hangs, this way up. */
  | 'wrong-way-up'
  /** Nothing is left to buy, or it is so already. */
  | 'done'
  | 'out-of-range'
  /** Never the player's fault: something that does not exist, or that makes no sense. */
  | 'invalid';
export type CommandResult = { ok: true } | { ok: false; reason: Refusal };

/**
 * What a machine did with a cell.
 * `struck`: it worked on it. `busy`: it was not ready, and the cell goes by untouched.
 * `off`: its peg is off. `held`: its feeler held it back. `spared`: there was nothing for it to do. In
 * all three it saved the stroke.
 */
export type Outcome = 'struck' | 'busy' | 'off' | 'held' | 'spared';

/** A cell has just arrived under a machine. One per machine per step of its strip. */
export interface MachineBeat {
  type: 'machine-beat';
  outcome: Outcome;
  /** Of a strike: whether it took. Nothing takes hold on land without grass. */
  took: boolean;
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

/** Something came off the land, because it was turned over before it had set or was shaken. */
export interface ThingFell {
  type: 'thing-fell';
  thing: Thing;
  cause: 'unset' | 'shaken';
  strip: string;
  /** The place it left. Always one on the strip, from 0 to one less than its cells. */
  place: number;
  /** Where it ends. On `land` it stands again. On `boards` there was no grass or no room for it. */
  onto: 'land' | 'boards' | 'net' | 'pit';
  /** On land and boards the place it lands on, in a net the bay above it, in the Pit 0. */
  at: number;
}

/** A hoist has lifted one thing out of a net and brought it to a machine, which can stand it again. */
export interface ThingHoisted {
  type: 'thing-hoisted';
  thing: Thing;
  strip: string;
  /** The bay of the net. */
  bay: number;
  machineId: number;
}

/** The share of a section, 0 to 1, that each thing covers. Sheep under snow count as 0. */
export type Cover = Record<'grass' | 'hill' | 'trees' | 'houses' | 'sheep' | 'snow', number>;
export type Sways = Pick<Cover, 'trees' | 'houses' | 'sheep'>;

/** A section has passed the window, and passengers have paid for it. */
export interface SectionSeen {
  type: 'section-seen';
  strip: string;
  /** The peg that counts for this section, 0 to 7. */
  peg: number;
  sight: Sight;
  /** What this place looked like when passengers last saw it, by day or by night. Empty if they never have since the splice. */
  last: Sight;
  cover: Cover;
  /** The share of the section, 0 to 1, whose things still swayed, not having set yet. Never more than `cover`. */
  sways: Sways;
  /** The kind that cost the most by it. Null if swaying cost nothing. */
  loose: Thing | null;
  /** What is left of the fare, 0 to 1, after swaying is marked down. */
  firmShare: number;
  /** `first`: never seen before in this game. `repeat`: like the section before it. */
  because: 'first' | 'fresh' | 'repeat' | 'seen-last-lap';
  /** What is left of the fare, 0 to 1, after repeats and memories are marked down. */
  share: number;
  /** Coins from all passengers. Always 0 for the mountains, which raise the fare of the land. */
  paid: number;
}

/**
 * A section has passed the night carriage on its way home, and the passengers there have paid for it.
 * The fields mean what they mean at the window, but `seen-last-lap` is for a place that still looks like `last`.
 */
export interface NightSeen extends Omit<SectionSeen, 'type'> {
  type: 'night-seen';
  because: Exclude<SectionSeen['because'], 'first'>;
}

/** Things that happened, for effects, sound and interface. Never saved. */
export type SimEvent =
  | { type: 'machine-placed' | 'machine-moved' | 'machine-removed' | 'pegs-set'; machineId: number; kind: string }
  /** `id` is what the machine carries now. */
  | { type: 'fitted'; machineId: number; kind: string; id: string | null }
  | { type: 'feeler-set'; machineId: number; kind: string; feels: Feel }
  | { type: 'shaft-set'; run: ShaftRun; fast: boolean }
  /** The shaft now turns the way it was set. */
  | { type: 'shaft-changed'; run: ShaftRun; fast: boolean }
  | MachineBeat
  | ThingFell
  | ThingHoisted
  | SectionSeen
  | NightSeen
  /** The night carriage hangs somewhere else now. */
  | { type: 'night-hung'; bay: number }
  /** The first movement, for which passengers clap once. */
  | { type: 'first-movement'; paid: number }
  | { type: 'locomotive-started' }
  | { type: 'unlocked'; id: string }
  | { type: 'upgraded'; id: string; level: number }
  /** `warning` counts from 1. The last one means that it is nearly over. */
  | { type: 'roll-low'; warning: number }
  | { type: 'spliced' }
  | { type: 'station-part-built'; parts: number }
  /** How far the arrival has got. `running` if the player has called it off. */
  | { type: 'arrival'; now: Arrival }
  | { type: 'run-began'; run: number }
  | { type: 'time-away-paid'; seconds: number; paid: number };

export type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

export type ReadonlyState = DeepReadonly<SimState>;
