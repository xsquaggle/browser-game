/** What the conductor has to say after the first shift: one note each, the first time that it matters. */
import { MAIN, MUDDLE, PEGS, cellCount, createState, mainStrip, nextUpgrade, speedLimits, steam } from '../../sim/index.ts';
import type { ReadonlyState } from '../../sim/index.ts';
import type { laterLessons } from '../../words/index.ts';
import { nameOf } from '../names.ts';
import { firstGreen, placeOfSection, secondsToWindow } from './course.ts';
import type { Card, Situation } from './course.ts';

type Id = keyof typeof laterLessons;

interface Note {
  readonly id: Id;
  /** Seconds for which it has to be so before anything is said. */
  readonly after: number;
  /** Seconds after which it is taken away even if nothing was done. */
  readonly stays: number;
  /** What it shows, for as long as there is a reason for it. */
  card(now: Situation): Omit<Card, 'id'> | null;
  /** Whether a change of the works answers it. The reason going away always does. */
  readonly isAnswered: 'by-any-change' | 'by-its-reason';
}

/** Seconds without a note after the last one. */
const APART = 15;
/** A machine that misses more than this share of its cells has too much to do. */
const TOO_MUCH = 0.1;
/** Sections a minute, up to which the works of the first shift can go. */
const FIRST_GEAR = speedLimits(createState(0)).fastest;
/** What a passenger counts, besides grass. */
const COUNTED = ['crimper', 'shepherd', 'planter', 'village-press'];

/** Whether the pegs ask for three things on one section. */
function plansMuddle(state: ReadonlyState): boolean {
  return Array.from({ length: PEGS }, (_, peg) => COUNTED.filter((kind) =>
    state.machines.some((machine) => machine.strip === MAIN && machine.kind === kind && machine.pegs[peg])).length).some((count) => count > 2);
}

const isDownstairs = ({ run }: { run: string }) => run === 'floor' || run === 'ceiling';

const NOTES: readonly Note[] = [
  {
    id: 'blank', after: 4, stays: 120, isAnswered: 'by-its-reason',
    card: ({ state, journal }) => {
      const section = firstGreen(state);
      if (section === null || journal.tickets[journal.latest]?.scene !== 'bare' || !state.machines.some(isDownstairs)) return null;
      return { values: { n: secondsToWindow(state, section) }, target: { on: 'land', place: placeOfSection(state, section) }, idle: true };
    },
  },
  {
    id: 'muddle', after: 3, stays: 60, isAnswered: 'by-its-reason',
    card: ({ state, journal: { tickets } }) => {
      const column = tickets.findIndex((ticket) => ticket?.scene === MUDDLE);
      return column < 0 || !plansMuddle(state) ? null : { target: { on: 'ticket', column } };
    },
  },
  {
    id: 'faster', after: 6, stays: 25, isAnswered: 'by-its-reason',
    card: ({ state }) => (state.levels.gearing > 0 && state.regulator > FIRST_GEAR ? {} : null),
  },
  {
    id: 'slow', after: 10, stays: 45, isAnswered: 'by-any-change',
    card: ({ state, journal }) => {
      if (!state.unlocked.includes('peg-drums')) return null;
      const slow = state.machines.find(({ id }) => {
        const marks = journal.marksOf(id).filter((mark) => mark !== null);
        const missed = marks.reduce((sum, { busy }) => sum + busy, 0);
        return missed > TOO_MUCH * marks.reduce((sum, { busy, struck }) => sum + busy + struck, 0);
      });
      return slow ? { values: { name: nameOf(slow.kind) }, target: { on: 'machine', machine: slow.id } } : null;
    },
  },
  {
    id: 'steam', after: 5, stays: 30, isAnswered: 'by-its-reason',
    card: ({ state }) => {
      const { used, available } = steam(state);
      return available - used < 1 && nextUpgrade(state, 'boiler') ? { target: { on: 'boiler' } } : null;
    },
  },
  {
    // The Company announces the Undercroft first.
    id: 'downstairs', after: 14, stays: 60, isAnswered: 'by-its-reason',
    card: ({ state }) => (state.unlocked.includes('undercroft') && !mainStrip(state).joined && !state.machines.some(isDownstairs)
      ? { target: { on: 'bay', strip: MAIN, run: 'floor', bay: 0 } }
      : null),
  },
  {
    id: 'shaft', after: 14, stays: 45, isAnswered: 'by-its-reason',
    card: ({ state }) => (state.levels.shafts > 0 && !Object.values(state.shafts).some(({ setFast }) => setFast) ? { target: { on: 'lever' } } : null),
  },
  {
    id: 'lap', after: 10, stays: 60, isAnswered: 'by-any-change',
    card: ({ state, journal: { tickets } }) => {
      const main = mainStrip(state);
      if (!main.joined || main.steps - state.splicedAt < cellCount(main)) return null;
      const column = tickets.findIndex((ticket) => ticket?.seen);
      return column < 0 ? null : { target: { on: 'ticket', column } };
    },
  },
];

/** Everything about the works that a player can change without paying, and which machines there are. */
function settingOf(state: ReadonlyState): string {
  const machines = state.machines.map(({ id, run, bay, pegs, fitting }) => [id, run, bay, pegs.map(Number).join(''), fitting].join(' '));
  return [state.regulator, ...Object.values(state.shafts).map(({ setFast }) => setFast), ...machines].join();
}

export class Later {
  readonly done: Set<string>;
  readonly #waited = new Map<Id, number>();
  #shown: { note: Note; card: Card; since: number; setting: string } | null = null;
  #apart = 0;

  constructor(done: Iterable<string>) {
    this.done = new Set([...done].filter((id) => NOTES.some((note) => note.id === id)));
  }

  /** What to show now, or null. */
  update(now: Situation, seconds: number): Card | null {
    this.#apart += seconds;
    if (now.place !== 'shed') return null;
    if (this.#shown) {
      const { note, setting } = this.#shown;
      const card = note.card(now);
      this.#shown.since += seconds;
      const isAnswered = card === null || (note.isAnswered === 'by-any-change' && settingOf(now.state) !== setting);
      if (!isAnswered && this.#shown.since < note.stays) return (this.#shown.card = { id: note.id, ...card });
      this.putAway();
      return null;
    }
    for (const note of NOTES) {
      if (this.done.has(note.id)) continue;
      const card = note.card(now);
      const waited = card ? (this.#waited.get(note.id) ?? 0) + seconds : 0;
      this.#waited.set(note.id, waited);
      if (!card || waited < note.after || this.#apart < APART) continue;
      this.#shown = { note, card: { id: note.id, ...card }, since: 0, setting: settingOf(now.state) };
      return this.#shown.card;
    }
    return null;
  }

  /** It has been read, or has done its work. */
  putAway(): void {
    if (!this.#shown) return;
    this.done.add(this.#shown.note.id);
    this.#shown = null;
    this.#apart = 0;
  }
}
