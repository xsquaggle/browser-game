/** What passengers see at the window, and what they pay for it. Rules 6, 7 and 10 in docs/game-bible.md. */
import { countryBonus, hasArrived, readCountry } from './ending.ts';
import { SET_AT } from './land.ts';
import type { Emit } from './land.ts';
import { BARE_FARE, NIGHT, SCENES, SNOW_MULTIPLIER, STATION_FARE, UPGRADE_NUMBERS, tuning } from './numbers.ts';
import { bayPlace } from './path.ts';
import { MAIN, MOUNTAINS, lapsSince, shedOf } from './shed.ts';
import { cellNumber, pegAt, sectionOf, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, LAND_FIELDS, THINGS, TICKS_PER_SECOND } from './types.ts';
import type { Country, DeepReadonly, Land, LandField, SectionSeen, Sight, SimState, Strip, Thing } from './types.ts';

const { fares } = tuning;
export const BARE = 'bare';
export const MUDDLE = 'muddle';
export const STATION = 'station';
export const SNOW = '+snow';

/** A sight without its snow. Passengers have seen a scene before in either weather. */
export const sceneOf = (sight: Sight): Sight => sight.replace(SNOW, '');

/** What passengers make of a section. */
export interface Look extends Pick<SectionSeen, 'sight' | 'cover' | 'sways' | 'loose' | 'firmShare'> {
  /** Per passenger, before repeats are marked down. */
  fare: number;
}

const COVERS = { tree: 'trees', house: 'houses', sheep: 'sheep' } as const;

/** Looks at a section as passengers do. Without a tick, everything on it has set. */
export function lookAt({ land }: { land: DeepReadonly<Land> }, section: number, tick = Infinity): Look {
  const first = section * CELLS_PER_SECTION;
  const share = (counts: (slot: number) => boolean) => {
    let covered = 0;
    for (let slot = first; slot < first + CELLS_PER_SECTION; slot++) if (counts(slot)) covered++;
    return covered / CELLS_PER_SECTION;
  };
  const covered = (field: LandField) => share((slot) => land[field][slot] !== 0);
  const swaying = (thing: Thing) => share((slot) => land[thing][slot] !== 0 && land[SET_AT[thing]][slot]! > tick);
  const shown = (part: number) => part >= fares.presentShare;

  const cover = {
    grass: covered('grass'),
    hill: covered('ground'),
    trees: covered('tree'),
    houses: covered('house'),
    sheep: covered('sheep'),
    snow: covered('snow'),
  };
  const sways = { trees: swaying('tree'), houses: swaying('house'), sheep: swaying('sheep') };
  const plain = { cover, sways, loose: null, firmShare: 1 };
  const parts = land.station[first]!;
  if (parts > 0) return { sight: STATION, fare: STATION_FARE.first + STATION_FARE.perPart * parts, ...plain };
  if (!shown(cover.grass)) return { sight: BARE, fare: BARE_FARE, ...plain };
  const snowy = shown(cover.snow);
  // Snow hides sheep.
  if (snowy) cover.sheep = sways.sheep = 0;

  const scene = SCENES.find(({ shows }) =>
    shows.hill === shown(cover.hill) &&
    shows.trees === shown(cover.trees) &&
    shows.houses === shown(cover.houses) &&
    shows.sheep === shown(cover.sheep));
  const { snow, ...things } = cover;
  const present = Object.values(things).filter(shown);
  const full = present.reduce((sum, part) => sum + part, 0);

  // Only what is part of the scene can take something off its fare.
  let loose: Thing | null = null;
  let [lost, most] = [0, 0];
  for (const thing of THINGS) {
    const part = shown(cover[COVERS[thing]]) ? sways[COVERS[thing]] : 0;
    lost += part * (1 - fares.looseShare);
    if (part > most) [loose, most] = [thing, part];
  }
  const firmShare = (full - lost) / full;
  const fare = ((scene?.fare ?? fares.muddle) * (full - lost) * (snowy ? 1 + (SNOW_MULTIPLIER - 1) * snow : 1)) / present.length;
  return { sight: `${scene?.id ?? MUDDLE}${snowy ? SNOW : ''}`, fare, cover, sways, loose, firmShare };
}

/** What a finished country looks like, section by section, in the order in which it passed the window. */
export function countrySights(country: Pick<Country, 'land'>): Sight[] {
  const cells = readCountry(country);
  const here = (field: string, i: number) => (field === 'station' ? i < CELLS_PER_SECTION : cells[i]![field as keyof typeof cells[number]]);
  const land = Object.fromEntries(LAND_FIELDS.map((field) => [field, cells.map((_, i) => (here(field, i) ? 1 : 0))])) as Land;
  return Array.from({ length: cells.length / CELLS_PER_SECTION }, (_, section) => lookAt({ land }, section).sight);
}

/** What is left of the fare for a sight, given what passengers have seen just before it and what this place looked like last. */
function remembered(strip: Strip, section: number, sight: Sight, before: Sight): { repeats: boolean; seen: boolean; share: number } {
  // Everyone wants to see how far the station has got.
  if (sight === STATION) return { repeats: false, seen: false, share: 1 };
  // Bare ground is no worse the second time.
  const repeats = sight !== BARE && sceneOf(sight) === sceneOf(before);
  const seen = sceneOf(sight) === sceneOf(strip.seenLast[section]!);
  const share = (repeats ? fares.alreadySeenShare : 1) * (seen ? fares.alreadySeenShare : 1);
  return { repeats, seen, share };
}

const whyLess = (repeats: boolean, seen: boolean) => (seen ? 'seen-last-lap' : repeats ? 'repeat' : 'fresh');

/**
 * The night carriage hangs on the way home. Day and night share one memory of each place, so whatever
 * changes between the window and the carriage is new to those at night, and new again at the window.
 */
function watchByNight(state: SimState, strip: Strip, emit: Emit): void {
  if (state.night === null) return;
  const place = bayPlace(strip.path, 'return', state.night)!;
  const section = sectionOf(slotAt(strip, place));
  const { fare, ...look } = lookAt(strip, section, state.tick);
  const { sight } = look;
  const { repeats, seen, share } = remembered(strip, section, sight, state.nightPassed);
  const last = strip.seenLast[section]!;
  state.nightPassed = strip.seenLast[section] = sight;
  const paid = fare * share * NIGHT.passengers * NIGHT.berthMultiplier * countryBonus(state);
  earn(state, paid);
  const because = whyLess(repeats, seen);
  emit({ type: 'night-seen', strip: strip.id, peg: pegAt(strip, place), last, ...look, because, share, paid });
}

/** Call once each time a strip has moved on by one cell, after the machines have worked. */
export function watch(state: SimState, strip: Strip, emit: Emit): void {
  const place = shedOf(strip).window;
  if (cellNumber(strip, place) % CELLS_PER_SECTION !== CELLS_PER_SECTION - 1) return;

  // Every bay has the last cell of a section at its middle now, so those at night see theirs in the same moment.
  if (strip.id === MAIN) watchByNight(state, strip, emit);
  const section = sectionOf(slotAt(strip, place));
  const { fare, ...look } = lookAt(strip, section, state.tick);
  const { sight } = look;
  const { repeats, seen, share } = remembered(strip, section, sight, strip.passed[0]!);
  let because: SectionSeen['because'] = whyLess(repeats, seen);
  const last = strip.seenLast[section]!;
  strip.passed = [sight, strip.passed[0]!];
  strip.seenLast[section] = sight;
  strip.fare = fare * share;

  let paid = 0;
  if (strip.id === MAIN) {
    paid = strip.fare * backdrop(state) * UPGRADE_NUMBERS.carriage.levels[state.levels.carriage]!;
    paid *= countryBonus(state);
    if (strip.joined && lapsSince(strip, state.splicedAt) < 1) paid *= fares.firstLapMultiplier;
    earn(state, paid);
    const scene = sceneOf(sight);
    if (![BARE, MUDDLE, STATION].includes(scene) && !state.postcards.includes(scene)) {
      state.postcards.push(scene);
      because = 'first';
    }
  }
  emit({ type: 'section-seen', strip: strip.id, peg: pegAt(strip, place), last, ...look, because, share, paid });
}

/** The mountains raise the fare of what passes in front. */
export function backdrop(state: DeepReadonly<SimState>): number {
  const mountains = state.strips.find((strip) => strip.id === MOUNTAINS);
  return mountains ? 1 + fares.backdropPerPoint * mountains.fare : 1;
}

function earn(state: SimState, paid: number): void {
  state.money += paid;
  state.recentFares[currentSecond(state)]! += paid;
}

function currentSecond(state: DeepReadonly<SimState>): number {
  return Math.floor(state.tick / TICKS_PER_SECOND) % tuning.timeAway.recentFaresWindowSeconds;
}

/** Call at the start of every tick. Makes room for a new second of fares when one begins. */
export function countSecond(state: SimState): void {
  if (state.tick % TICKS_PER_SECOND === 0) state.recentFares[currentSecond(state)] = 0;
}

/** What regular passengers have paid by the time the player comes back. */
export function fareForTimeAway(state: DeepReadonly<SimState>, seconds: number): number {
  const { ignoredBelowSeconds, paidShareOfRecentFares, recentFaresWindowSeconds, mostPaidMinutesOfFullFares } =
    tuning.timeAway;
  if (seconds < ignoredBelowSeconds || hasArrived(state)) return 0;
  const perSecond = state.recentFares.reduce((sum, paid) => sum + paid, 0) / recentFaresWindowSeconds;
  return perSecond * Math.min(seconds * paidShareOfRecentFares, mostPaidMinutesOfFullFares * 60);
}
