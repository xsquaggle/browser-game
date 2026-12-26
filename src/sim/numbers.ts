/**
 * Reads the design numbers that the rules need out of the content manifest, once. The rules
 * hold no numbers of their own, so game design can tune everything in src/content.
 */
import { manifest } from '../content/manifest.ts';
import type { DesignNumbers } from '../content/schema.ts';
import { tuning } from '../content/tuning.ts';
import { CELLS_PER_SECTION, FEELS, THINGS, TICKS_PER_SECOND, UPGRADES } from './types.ts';
import type { Feel, Thing, Upgrade } from './types.ts';

function design(id: string): DesignNumbers {
  const numbers = manifest.find((entry) => entry.id === id)?.design;
  if (!numbers || 'notNeeded' in numbers) throw new Error(`the manifest has no design numbers for "${id}"`);
  return numbers as DesignNumbers;
}

function number(id: string, key: string): number {
  const value = design(id)[key];
  if (typeof value !== 'number') throw new Error(`"${id}" in the manifest needs a number called ${key}`);
  return value;
}

function list<T extends string | number>(id: string, key: string): readonly T[] {
  const value = design(id)[key];
  if (!Array.isArray(value)) throw new Error(`"${id}" in the manifest needs a list called ${key}`);
  return value as readonly T[];
}

export interface MachineNumbers {
  id: string;
  /** What it covers, on a slow shaft: sections a minute. */
  sectionsPerMinute: number;
  steam: number;
  price: number;
  upright: boolean;
  hanging: boolean;
}

/** The machines a player can place, by id. */
export const MACHINES: ReadonlyMap<string, MachineNumbers> = new Map(
  manifest
    .filter((entry) => entry.kind === 'machine' && entry.design && 'placeable' in entry.design && entry.design.placeable)
    .map(({ id }) => {
      const runs = list<string>(id, 'worksOnRuns');
      return [id, {
        id,
        sectionsPerMinute: number(id, 'paceSectionsPerMinute'),
        steam: number(id, 'steam'),
        price: number(id, 'price'),
        upright: runs.includes('upright'),
        hanging: runs.includes('hanging'),
      }];
    }),
);

/** What one machine can carry, and what it then does differently. */
export interface Fitting {
  id: string;
  /** Kinds of machine that can carry it. */
  fits: readonly string[];
  price: number;
  /** What must be unlocked first. */
  needs: string | null;
  /** How long what it stands on the land takes to set, compared with what other machines stand there. */
  setSecondsMultiplier: number;
  /** What a player can set its feeler to. Empty if it is none. */
  feels: readonly Feel[];
  /**
   * Cells between the machine and a blade ahead of it, which shoves off whatever stands where the peg is in.
   * The machine then works only there as well. 0 if there is no blade.
   */
  shovesAhead: number;
  /** The machine takes off what stands, and leaves hills, grass and snow. */
  keepsGround: boolean;
}

/** Everything that fits onto a machine, by id. */
export const FITTINGS: ReadonlyMap<string, Fitting> = new Map(
  manifest.filter(({ kind }) => kind === 'fitting').map(({ id }): [string, Fitting] => {
    const { fits, price, needs, setSecondsMultiplier, feels, shovesAhead, keepsGround, ...unknown } = design(id);
    // An effect with a wrong name would do nothing, and nobody would notice.
    if (Object.keys(unknown).length > 0) throw new Error(`"${id}" in the manifest: no fitting has ${Object.keys(unknown)}`);
    const fitting: Fitting = {
      id,
      fits: list<string>(id, 'fits'),
      price: number(id, 'price'),
      needs: needs === undefined ? null : list<string>(id, 'needs')[0]!,
      setSecondsMultiplier: setSecondsMultiplier === undefined ? 1 : number(id, 'setSecondsMultiplier'),
      feels: feels === undefined ? [] : list<Feel>(id, 'feels'),
      shovesAhead: shovesAhead === undefined ? 0 : number(id, 'shovesAhead'),
      keepsGround: keepsGround === true,
    };
    if (fitting.feels.some((feel) => !FEELS.includes(feel))) throw new Error(`"${id}" in the manifest feels something unknown`);
    if (!Number.isInteger(fitting.shovesAhead) || fitting.shovesAhead < 0) throw new Error(`"${id}" in the manifest shoves between two cells`);
    if (fitting.fits.some((kind) => !MACHINES.has(kind))) throw new Error(`"${id}" in the manifest fits an unknown machine`);
    return [id, fitting];
  }),
);

export interface UpgradeNumbers {
  prices: readonly number[];
  /** What each level gives, beginning with the one the player starts on. */
  levels: readonly number[];
  /** What must be unlocked before each step. */
  needs: readonly (string | null)[];
}

const LEVELS: Record<Upgrade, string> = {
  carriage: 'passengers',
  boiler: 'steam',
  gearing: 'fastestSectionsPerMinute',
  shafts: 'fastRuns',
};

export const UPGRADE_NUMBERS = Object.fromEntries(
  UPGRADES.map((id) => {
    const prices = list<number>(id, 'prices');
    const levels = list<number>(id, LEVELS[id]);
    if (levels.length !== prices.length + 1) throw new Error(`"${id}" needs one level more than it has prices`);
    // A single need covers every step.
    const needs = 'needs' in design(id) ? list<string>(id, 'needs') : [];
    return [id, { prices, levels, needs: prices.map((_, step) => needs[step] ?? needs[0] ?? null) }];
  }),
) as unknown as Record<Upgrade, UpgradeNumbers>;

/** How much more every machine on a run does when its shaft turns fast. */
export const FAST_SHAFT_PACE = number('shafts', 'paceMultiplier');

/** What has to happen before something is offered: another unlock, and so many whole laps since the splice. */
export interface Wait {
  needs: string | null;
  afterLaps: number;
}

const waitOf = (id: string): Wait => ({
  needs: 'needs' in design(id) ? (list<string>(id, 'needs')[0] ?? null) : null,
  afterLaps: 'afterLaps' in design(id) ? number(id, 'afterLaps') : 0,
});

export const STATION_WAIT = waitOf('station');

/** What the player unlocks by paying, one after the other, each under a sheet with its price. */
export const PAID_UNLOCKS: readonly ({ id: string; price: number } & Wait)[] = manifest
  .filter(({ design: d }) => d && 'unlockPrice' in d && (d.unlockPrice as number) > 0)
  .map(({ id }) => ({
    id,
    price: number(id, 'unlockPrice'),
    order: number(id, 'unlockOrder'),
    ...waitOf(id),
  }))
  .sort((a, b) => a.order - b.order);

export interface Scene {
  id: string;
  fare: number;
  shows: { hill: boolean; trees: boolean; houses: boolean; sheep: boolean };
}

export const SCENES: readonly Scene[] = manifest
  .filter((entry) => entry.id.startsWith('scene-'))
  .map(({ id }) => {
    const shows = list<string>(id, 'shows');
    const has = (thing: string) => shows.includes(thing);
    return {
      id,
      fare: number(id, 'fare'),
      shows: { hill: has('hill'), trees: has('trees'), houses: has('houses'), sheep: has('sheep') },
    };
  });

export const SET_TICKS = Object.fromEntries(
  THINGS.map((thing) => [thing, number(thing, 'setSeconds') * TICKS_PER_SECOND]),
) as Record<Thing, number>;

export const ROLL_CELLS = number('roll', 'sections') * CELLS_PER_SECTION;
export const STATION_PRICES = list<number>('station', 'partPrices');
export const STATION_FARE = { first: number('station', 'fare'), perPart: number('station', 'farePerPart') };
export const ARRIVAL = {
  gatherSeconds: number('arrival', 'gatherSeconds'),
  brakeSeconds: number('arrival', 'brakeSeconds'),
  crawlSectionsPerMinute: number('arrival', 'crawlSectionsPerMinute'),
  letGoWithinSections: number('arrival', 'letGoWithinSections'),
  pulledInFaster: number('arrival', 'pulledInFaster'),
};
export const FARE_BONUS_PER_COUNTRY = number('arrival', 'fareBonusPerCountry');
export const BARE_FARE = number('blank-ground', 'fare');
export const SNOW_MULTIPLIER = number('snow', 'fareMultiplier');
export const MONEY_AT_START = number('fares', 'atStart');
export const CELLS_PER_CRANK = CELLS_PER_SECTION / number('crank', 'turnsPerSection');
export const SLOWEST = number('regulator', 'slowestSectionsPerMinute');
export const MOUNTAIN_SPEED_SHARE = number('mountain-strip', 'speedShare');
/** Whether each section of the mountains arrives with a hill on it. */
export const WORN_HILLS: readonly boolean[] = Array.from(String(design('mountain-strip')['wornHills']), (hill) => hill === '1');
export const HOIST_REACH = number('nets', 'hoistReachBays');
export const NIGHT = {
  passengers: number('night-carriage', 'passengers'),
  /** How many fares each of them pays for one view. */
  berthMultiplier: number('night-carriage', 'berthMultiplier'),
  bays: number('night-carriage', 'bays'),
  /** Where its middle hangs at first, if there is room. */
  arrivesAtBay: number('night-carriage', 'arrivesAtBay'),
};
export const FREE_SHAKERS = number('splice', 'freeShakers');

export interface Keepsake {
  id: string;
  /** Unlocked from the start. */
  opens: readonly string[];
  /** Upgrades that begin one step up. */
  raises: readonly Upgrade[];
  /** How much longer the roll is. */
  rollMultiplier: number;
  /** A machine that stands on the stage from the start, and its bay, counted from 1. */
  machine: string | null;
  bay: number;
}

export const KEEPSAKES: readonly Keepsake[] = manifest
  .filter((entry) => entry.design && 'keepsake' in entry.design)
  .map(({ id }) => {
    const has = (key: string) => key in design(id);
    return {
      id,
      opens: has('opens') ? list<string>(id, 'opens') : [],
      raises: has('raises') ? list<Upgrade>(id, 'raises') : [],
      rollMultiplier: has('rollMultiplier') ? number(id, 'rollMultiplier') : 1,
      machine: has('machine') ? String(design(id)['machine']) : null,
      bay: has('bay') ? number(id, 'bay') : 0,
    };
  });
export const KEEPSAKES_OFFERED = number('next-run', 'keepsakesOffered');

export { tuning };
