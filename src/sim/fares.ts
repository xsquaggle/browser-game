/** What passengers see at the window, and what they pay for it. Rules 6, 7 and 10 in docs/game-bible.md. */
import { countryBonus, hasArrived, readCountry } from './ending.ts';
import type { Emit } from './land.ts';
import { BARE_FARE, SCENES, SNOW_MULTIPLIER, STATION_FARE, UPGRADE_NUMBERS, tuning } from './numbers.ts';
import { MAIN, MOUNTAINS, lapsSince, shedOf } from './shed.ts';
import { cellNumber, pegAt, sectionOf, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, LAND_FIELDS, TICKS_PER_SECOND } from './types.ts';
import type { Country, Cover, DeepReadonly, Land, SectionSeen, Sight, SimState, Strip } from './types.ts';

const { fares } = tuning;
export const BARE = 'bare';
export const MUDDLE = 'muddle';
export const STATION = 'station';
export const SNOW = '+snow';

/** The scene that a section shows, its fare per passenger before repeats are marked down, and what covers it. */
export function lookAt({ land }: { land: DeepReadonly<Land> }, section: number): { sight: Sight; fare: number; cover: Cover } {
  const share = (list: readonly number[]) => {
    let covered = 0;
    for (let i = 0; i < CELLS_PER_SECTION; i++) if (list[section * CELLS_PER_SECTION + i] !== 0) covered++;
    return covered / CELLS_PER_SECTION;
  };
  const shown = (covered: number) => covered >= fares.presentShare;

  const cover = {
    grass: share(land.grass),
    hill: share(land.ground),
    trees: share(land.tree),
    houses: share(land.house),
    sheep: share(land.sheep),
    snow: share(land.snow),
  };
  const parts = land.station[section * CELLS_PER_SECTION]!;
  if (parts > 0) return { sight: STATION, fare: STATION_FARE.first + STATION_FARE.perPart * parts, cover };
  if (!shown(cover.grass)) return { sight: BARE, fare: BARE_FARE, cover };
  const snowy = shown(cover.snow);
  // Snow hides sheep.
  if (snowy) cover.sheep = 0;

  const scene = SCENES.find(({ shows }) =>
    shows.hill === shown(cover.hill) &&
    shows.trees === shown(cover.trees) &&
    shows.houses === shown(cover.houses) &&
    shows.sheep === shown(cover.sheep));
  const { snow, ...things } = cover;
  const present = Object.values(things).filter(shown);
  const fullness = present.reduce((sum, part) => sum + part, 0) / present.length;
  const fare = (scene?.fare ?? fares.muddle) * fullness * (snowy ? 1 + (SNOW_MULTIPLIER - 1) * snow : 1);
  return { sight: `${scene?.id ?? MUDDLE}${snowy ? SNOW : ''}`, fare, cover };
}

/** What a finished country looks like, section by section, in the order in which it passed the window. */
export function countrySights(country: Pick<Country, 'land'>): Sight[] {
  const cells = readCountry(country);
  const here = (field: string, i: number) => (field === 'station' ? i < CELLS_PER_SECTION : cells[i]![field as keyof typeof cells[number]]);
  const land = Object.fromEntries(LAND_FIELDS.map((field) => [field, cells.map((_, i) => (here(field, i) ? 1 : 0))])) as Land;
  return Array.from({ length: cells.length / CELLS_PER_SECTION }, (_, section) => lookAt({ land }, section).sight);
}

/** What is left of the fare for a sight, given what passengers have seen just before it and on earlier laps. */
function remembered(strip: Strip, section: number, sight: Sight): Pick<SectionSeen, 'because' | 'share'> {
  // Everyone wants to see how far the station has got.
  if (sight === STATION) return { because: 'fresh', share: 1 };
  // Bare ground is no worse the second time.
  const repeats = sight !== BARE && strip.passed.includes(sight);
  const share = repeats ? fares.repeatedShare : 1;
  if (sight === strip.seenLast[section]) return { because: 'seen-last-lap', share: share * fares.seenLastLapShare };
  if (sight === strip.seenBefore[section]) return { because: 'seen-lap-before', share: share * fares.seenLapBeforeShare };
  return { because: repeats ? 'repeat' : 'fresh', share };
}

/** Call once each time a strip has moved on by one cell, after the machines have worked. */
export function watch(state: SimState, strip: Strip, emit: Emit): void {
  const place = shedOf(strip).window;
  if (cellNumber(strip, place) % CELLS_PER_SECTION !== CELLS_PER_SECTION - 1) return;

  const section = sectionOf(slotAt(strip, place));
  const { sight, fare, cover } = lookAt(strip, section);
  const { share, ...memory } = remembered(strip, section, sight);
  let { because } = memory;
  strip.passed = [sight, strip.passed[0]!];
  strip.seenBefore[section] = strip.seenLast[section]!;
  strip.seenLast[section] = sight;
  strip.fare = fare * share;

  let paid = 0;
  if (strip.id === MAIN) {
    paid = strip.fare * backdrop(state, sight) * UPGRADE_NUMBERS.carriage.levels[state.levels.carriage]!;
    paid *= countryBonus(state);
    if (strip.joined && lapsSince(strip, state.splicedAt) < 1) paid *= fares.firstLapMultiplier;
    earn(state, paid);
    const scene = sight.replace(SNOW, '');
    if (![BARE, MUDDLE, STATION].includes(scene) && !state.postcards.includes(scene)) {
      state.postcards.push(scene);
      because = 'first';
    }
  }
  emit({ type: 'section-seen', strip: strip.id, peg: pegAt(strip, place), sight, cover, because, share, paid });
}

/** The mountains raise the fare of what passes in front, unless they show the same. */
export function backdrop(state: DeepReadonly<SimState>, sight: Sight): number {
  const mountains = state.strips.find((strip) => strip.id === MOUNTAINS);
  return !mountains || mountains.passed[0] === sight ? 1 : 1 + fares.backdropPerPoint * mountains.fare;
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
