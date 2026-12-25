/**
 * What the last eight sections looked like and paid, and what each machine did to them. The
 * ticket strip and the timetable show it. Eight columns, one for each peg, because every
 * machine and the window read the same number off the same section of land.
 */
import { manifest } from '../content/manifest.ts';
import { tuning } from '../content/tuning.ts';
import {
  BARE, CELLS_PER_SECTION, MAIN, MUDDLE, PEGS, SNOW, STATION, backdrop, bayPlace, cellCount, cellNumber, mainStrip, pegAt,
  sceneOf, sectionOf, slotAt, upgradeLevel,
} from '../sim/index.ts';
import { labels } from '../words/index.ts';
import type { Cover, MachineBeat, ReadonlyState, SectionSeen, SimEvent, Sight } from '../sim/index.ts';

/** Why a section paid less than it could have. Each has its sentence in src/words. */
export type Cause = Exclude<keyof typeof labels.losses, 'none'>;
export const CAUSES = (Object.keys(labels.losses) as (keyof typeof labels.losses)[]).filter((cause) => cause !== 'none');

export interface Ticket {
  sight: Sight;
  /** The scene without its snow, as the manifest names it. */
  scene: string;
  snowy: boolean;
  /** Null if it is only known from a save. */
  cover: Cover | null;
  because: SectionSeen['because'];
  paid: number;
  /** Like the section before it. */
  repeated: boolean;
  /** Like the same place last time round. */
  seen: boolean;
  /** Parts of the station on it. */
  station: number;
  /** How fully its scene is covered, 0 to 1. */
  fullness: number;
  lost: Readonly<Partial<Record<Cause, number>>>;
  /** What it paid more, or less, than the ticket in the same column before it. Null if there was none. */
  change: number | null;
  /** Counts up with every ticket, so that a new one can be told from an old one. */
  serial: number;
}

/** What a machine did to the last section in a column, in cells. */
export type Mark = Record<keyof typeof labels.machineStatus, number>;

/** A loss below this share of what a ticket paid is not worth a word. */
const NOTICED = 0.06;
const PRESENT = tuning.fares.presentShare;
const SHOWN = ['hill', 'grass', 'trees', 'houses', 'sheep'] as const;
type Shown = (typeof SHOWN)[number];
const THIN = {
  hill: 'thin-hill', grass: 'thin-grass', trees: 'thin-trees', houses: 'thin-houses', sheep: 'thin-sheep',
} as const satisfies Record<Shown, Cause>;

export const scenes: readonly { id: string; fare: number; shows: readonly Shown[] }[] = manifest
  .filter(({ id }) => id.startsWith('scene-'))
  .map(({ id, design }) => ({ id, ...(design as unknown as { fare: number; shows: readonly Shown[] }) }));
const bareFare = (manifest.find(({ id }) => id === 'blank-ground')!.design as unknown as { fare: number }).fare;
const station = manifest.find(({ id }) => id === 'station')!.design as unknown as { fare: number; farePerPart: number };
const snowPays = (manifest.find(({ id }) => id === 'snow')!.design as unknown as { fareMultiplier: number }).fareMultiplier;

/** What covers enough of a section to be part of its scene. */
export function partsOf(cover: Cover): Shown[] {
  return SHOWN.filter((part) => cover[part] >= PRESENT);
}

/** The best scene that can be had by taking things away from these. Grass has to stay. */
export function bestWithin(parts: readonly Shown[]): { id: string; fare: number } | null {
  const within = scenes.filter(({ shows }) => shows.every((part) => parts.includes(part)));
  return within.reduce<{ id: string; fare: number } | null>((best, scene) => (best && best.fare >= scene.fare ? best : scene), null);
}

/** The sentence that a ticket is explained with: what cost it the most, or else what became of it. */
export function reasonFor(ticket: Ticket): keyof typeof labels.ticketReasons {
  const dearest = CAUSES.reduce<Cause | null>((best, cause) => {
    return (ticket.lost[cause] ?? 0) > (best ? ticket.lost[best]! : ticket.paid * NOTICED) ? cause : best;
  }, null);
  if (ticket.seen && ticket.repeated && (dearest === 'repeat' || dearest === 'seen-last-lap')) return 'seen-and-repeated';
  return dearest ?? (ticket.scene === BARE ? 'bare' : ticket.because);
}

export class Journal {
  readonly tickets: (Ticket | null)[] = new Array<Ticket | null>(PEGS).fill(null);
  /** Column of the ticket printed last. */
  latest = -1;
  #marks = new Map<number, (Mark | null)[]>();
  /** The section each mark is about, to know when the next one begins. */
  #numbers = new Map<number, number[]>();
  #serial = 0;
  #steps = 0;
  #strip: unknown = null;

  /** Call once per frame with what happened since the last one. */
  update(state: ReadonlyState, events: readonly SimEvent[]): void {
    const main = mainStrip(state);
    // Another strip, or one that ran backwards, is another game.
    if (this.#strip === null || main.steps < this.#steps) this.#open(state);
    this.#strip = main.id;
    this.#steps = main.steps;

    for (const event of events) {
      if (event.type === 'machine-beat') this.#mark(event);
      if (event.type === 'section-seen' && event.strip === MAIN) this.#print(state, event);
      if (event.type === 'machine-removed') this.#marks.delete(event.machineId);
    }
  }

  marksOf(machineId: number): readonly (Mark | null)[] {
    return this.#marks.get(machineId) ?? [];
  }

  /** Coins a minute at the speed of the belt now, going by the last eight sections. */
  rate(state: ReadonlyState): number {
    return this.#perMinute(state, (ticket) => ticket.paid);
  }

  /** What each cause costs, in coins a minute, the dearest first. */
  losses(state: ReadonlyState): { cause: Cause; perMinute: number }[] {
    return CAUSES.map((cause) => ({ cause, perMinute: this.#perMinute(state, (ticket) => ticket.lost[cause] ?? 0) }))
      .filter(({ perMinute }) => perMinute > 0)
      .sort((a, b) => b.perMinute - a.perMinute);
  }

  #perMinute(state: ReadonlyState, value: (ticket: Ticket) => number): number {
    const printed = this.tickets.filter((ticket) => ticket !== null);
    if (printed.length === 0) return 0;
    const sectionsPerMinute = (mainStrip(state).speed * 60) / CELLS_PER_SECTION;
    return (printed.reduce((sum, ticket) => sum + value(ticket), 0) / printed.length) * sectionsPerMinute;
  }

  /** Starts over. The tickets come back from what passengers remember of the sections past the window. */
  #open(state: ReadonlyState): void {
    this.tickets.fill(null);
    this.latest = -1;
    this.#marks.clear();
    this.#numbers.clear();
    const main = mainStrip(state);
    const window = windowPlace(state);
    // The last cell of the section that was seen last lies somewhere between the window and a section past it.
    const past = window + ((cellNumber(main, window) + 1) % CELLS_PER_SECTION);
    let before: Sight | undefined;
    for (let back = PEGS - 1; back >= 0; back--) {
      const place = past + back * CELLS_PER_SECTION;
      if (place >= cellCount(main) || cellNumber(main, place) < cellCount(main)) continue;
      const sight = main.seenLast[sectionOf(slotAt(main, place))];
      if (!sight) continue;
      const because = sight !== BARE && sight === before ? 'repeat' : 'fresh';
      const share = because === 'repeat' ? tuning.fares.alreadySeenShare : 1;
      const paid = fullFare(state, sight) * share * perPassenger(state);
      this.#print(state, { type: 'section-seen', strip: MAIN, peg: pegAt(main, place), sight, because, share, paid });
      before = sight;
    }
  }

  #print(state: ReadonlyState, seen: Omit<SectionSeen, 'cover' | 'last'> & { cover?: Cover }): void {
    const { peg: column, sight, because, share, paid } = seen;
    const cover = seen.cover ?? null;
    const scene = sceneOf(sight);
    const parts = cover ? partsOf(cover) : [];
    const fullness = cover && scene !== BARE && parts.length > 0 ? parts.reduce((sum, part) => sum + cover[part], 0) / parts.length : 1;
    const worth = perPassenger(state);
    const full = fullFare(state, sight) * worth;

    const lost: Partial<Record<Cause, number>> = {};
    // Gaps cost by the average cover, so each part bears its own share of them.
    if (cover && fullness < 1) for (const part of parts) lost[THIN[part]] = (full * (1 - cover[part])) / parts.length;
    if (share < 1) {
      // Both can be true of one section. Then the repeat is what would be left if it had not been seen before.
      const seen = because === 'seen-last-lap';
      const repeated = seen ? share / tuning.fares.alreadySeenShare : share;
      if (seen) lost[because] = full * fullness * (repeated - share);
      if (repeated < 0.99) lost.repeat = full * fullness * (1 - repeated);
    }
    if (scene === MUDDLE) lost.muddle = Math.max(0, (bestWithin(parts)?.fare ?? 0) * worth - full);
    // Bare land could have been what its neighbours are.
    if (scene === BARE) lost.bare = Math.max(0, this.#usual() - paid);

    const before = this.tickets[column];
    this.tickets[column] = {
      sight, scene, snowy: sight.endsWith(SNOW), cover, because, paid, fullness, lost,
      station: scene === STATION ? state.stationParts : 0,
      repeated: (lost.repeat ?? 0) > 0, seen: because === 'seen-last-lap',
      change: before ? paid - before.paid : null,
      serial: ++this.#serial,
    };
    this.latest = column;
  }

  /** What a ticket that is not bare could pay, on average. */
  #usual(): number {
    const printed = this.tickets.filter((ticket) => ticket !== null && ticket.scene !== BARE) as Ticket[];
    if (printed.length === 0) return 0;
    const could = (ticket: Ticket) => ticket.paid + CAUSES.reduce((sum, cause) => sum + (ticket.lost[cause] ?? 0), 0);
    return printed.reduce((sum, ticket) => sum + could(ticket), 0) / printed.length;
  }

  #mark(beat: MachineBeat): void {
    const { machineId, kind, outcome, took } = beat;
    const number = Math.floor((beat.step - beat.place) / CELLS_PER_SECTION);
    const column = number % PEGS;
    let marks = this.#marks.get(machineId);
    let numbers = this.#numbers.get(machineId);
    if (!marks || !numbers) {
      this.#marks.set(machineId, (marks = new Array<Mark | null>(PEGS).fill(null)));
      this.#numbers.set(machineId, (numbers = new Array<number>(PEGS).fill(-1)));
    }
    if (numbers[column] !== number) {
      numbers[column] = number;
      marks[column] = { struck: 0, busy: 0, off: 0, held: 0, spared: 0, lifted: 0, noGrass: 0 };
    }
    // The Crimper finds nothing to do only where something stands, and lifts over it.
    const lifted = outcome === 'spared' && kind === 'crimper';
    marks[column]![outcome === 'struck' && !took ? 'noGrass' : lifted ? 'lifted' : outcome] += 1;
  }
}

/** The place where passengers judge the land. */
function windowPlace(state: ReadonlyState): number {
  return bayPlace(mainStrip(state).path, 'stage', tuning.shed.windowBay - 1)!;
}

/** What one passenger pays for a sight that is new and fully covered. */
function fullFare(state: ReadonlyState, sight: Sight): number {
  const scene = sceneOf(sight);
  if (scene === BARE) return bareFare;
  if (scene === STATION) return station.fare + station.farePerPart * state.stationParts;
  const fare = scenes.find(({ id }) => id === scene)?.fare ?? tuning.fares.muddle;
  return sight.endsWith(SNOW) ? fare * snowPays : fare;
}

/** Everything that multiplies the fare of one passenger. */
function perPassenger(state: ReadonlyState): number {
  const main = mainStrip(state);
  const firstLap = main.joined && main.steps - state.splicedAt < cellCount(main);
  return upgradeLevel(state, 'carriage') * backdrop(state) * (firstLap ? tuning.fares.firstLapMultiplier : 1);
}
