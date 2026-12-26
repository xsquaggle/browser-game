/**
 * What the conductor teaches, and when. Nothing in here touches the page. Every lesson ends when the player has
 * done the thing, however they came to do it, and whoever is ahead of the lessons is never held back.
 */
import { tuning } from '../../content/tuning.ts';
import { CELLS_PER_SECTION, MAIN, PEGS, bayPlace, cellCount, machinePrice, mainStrip, nextUnlock } from '../../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState } from '../../sim/index.ts';
import type { LessonId } from '../../words/index.ts';
import type { Journal } from '../journal.ts';

/** What a lesson is about. The string is tied to it. */
export type Target =
  | { readonly on: 'crank' | 'seat' | 'sheet' | 'rack' | 'boiler' | 'lever' }
  | { readonly on: 'bay'; readonly strip: string; readonly run: string; readonly bay: number }
  /** A spot on the land of the main strip, which moves on with it. On the stage the train hides it, before it is in the windows. */
  | { readonly on: 'land'; readonly place: number; readonly isHidden: boolean }
  | { readonly on: 'machine'; readonly machine: number }
  | { readonly on: 'ticket'; readonly column: number }
  | { readonly on: 'peg'; readonly machine: number; readonly column: number };

export interface Card {
  readonly id: LessonId;
  readonly values?: Readonly<Record<string, string | number>>;
  readonly target?: Target;
  /** Nothing is asked for at the moment, so a notice may take its place for a while. */
  readonly idle?: boolean;
}

/** What the lessons go by. */
export interface Situation {
  readonly state: ReadonlyState;
  readonly journal: Journal;
  readonly place: 'carriage' | 'shed' | 'between';
  /** The bay in which the crane would like to see the machine that it holds out, or null. */
  readonly bay: number | null;
  /** The kind of machine that the player is about to set down, or null. */
  readonly inHand: string | null;
  /** The player has pointed at a ticket for long enough to have read it. */
  readonly hasReadTicket: boolean;
}

interface Step {
  /** Remembered under this name. Also the note that asks for it, mostly. */
  readonly id: string;
  /** Whether the works show that this has been done. Then everything before it has been overtaken as well. */
  isPast(state: ReadonlyState): boolean;
  isDone?(now: Situation): boolean;
  /** What to show until then. Null while the picture is in the middle of something. */
  card(now: Situation): Card | null;
}

type ReadonlyMachine = DeepReadonly<Machine>;

const stands = (state: ReadonlyState, kind: string) => state.machines.some((machine) => machine.kind === kind);
const has = (state: ReadonlyState, id: string) => state.unlocked.includes(id);

function hasMoved(state: ReadonlyState): boolean {
  const main = mainStrip(state);
  return main.joined || main.phase > 0 || main.steps > cellCount(main);
}

/** The place at which passengers judge the land. */
export function windowPlace(state: ReadonlyState): number {
  return bayPlace(mainStrip(state).path, 'stage', tuning.shed.windowBay - 1)!;
}

/** What to tie the string to for a section. */
export function landOf(state: ReadonlyState, section: number): Target {
  const place = placeOfSection(state, section);
  const train = bayPlace(mainStrip(state).path, 'stage', tuning.shed.stageBaysBeforeWindow)!;
  return { on: 'land', place, isHidden: place > train - CELLS_PER_SECTION / 2 };
}

/** Where the middle of a section lies now. Sections are numbered in the order in which they left the roll. */
export function placeOfSection(state: ReadonlyState, section: number): number {
  const main = mainStrip(state);
  // A cell reaches from its place to the next.
  return main.steps + main.phase + 1 - (section + 0.5) * CELLS_PER_SECTION;
}

export function sectionAt(state: ReadonlyState, place: number): number {
  return Math.floor((mainStrip(state).steps - place) / CELLS_PER_SECTION);
}

/** Whole seconds until all of a section has passed the window, and is paid for. */
export function secondsToWindow(state: ReadonlyState, section: number): number {
  const { speed } = mainStrip(state);
  const cells = windowPlace(state) + CELLS_PER_SECTION / 2 - placeOfSection(state, section);
  return speed > 0 ? Math.max(1, Math.ceil(cells / speed)) : 1;
}

/** The foremost section with grass on it that has not reached the window, or null. */
export function firstGreen(state: ReadonlyState): number | null {
  const main = mainStrip(state);
  const cells = cellCount(main);
  for (let place = windowPlace(state); place >= 0; place--) {
    if (main.land.grass[(((main.steps - place) % cells) + cells) % cells]! > 0) return sectionAt(state, place);
  }
  return null;
}

/** What the machines on the main strip make of the sections that belong to a peg. */
function planOf(machines: readonly ReadonlyMachine[], peg: number): string {
  return [...new Set(machines.filter(({ strip, pegs }) => strip === MAIN && pegs[peg]).map(({ kind }) => kind))].sort().join();
}

/** How many of the eight sections will look like the one before them. After the eighth comes the first again. */
export function alike(state: ReadonlyState): number {
  const plans = Array.from({ length: PEGS }, (_, peg) => planOf(state.machines, peg));
  return plans.filter((plan, peg) => plan === plans[(peg + PEGS - 1) % PEGS]).length;
}

const isPegOut = (state: ReadonlyState) => state.machines.some(({ pegs }) => pegs.includes(false));

/** Seconds for which something is shown that asks for nothing. */
const LOOK = { works: 8, change: 3, rest: 14 };
/** With so few left, and after so many seconds, the views take turns well enough. */
const NEARLY = { alike: 2, after: 40 };

/** The ten lessons of the first shift, one after the other. */
export class Course {
  /** What the player has done, in the order of `steps`. */
  readonly done: Set<string>;
  readonly #steps: readonly Step[];
  /** The section that the string is tied to, by its number. */
  #followed: number | null = null;
  /** The columns that a note points at, for as long as it is shown. */
  #column: number | null = null;
  #pegs = '';
  /** The first section that comes out differently after the last change. */
  #changed: number | null = null;
  #step: Step | null = null;
  /** Seconds that this step has been on. */
  #since = 0;

  constructor(done: Iterable<string>) {
    this.#steps = [
      { id: 'crank', isPast: hasMoved, card: ({ place }) => (place === 'carriage' ? { id: 'crank', target: { on: 'crank' } } : null) },
      { id: 'crimper', isPast: (state) => stands(state, 'crimper'), card: (now) => (this.#since < LOOK.works && now.place !== 'carriage' ? { id: 'works' } : bring(now, 'crimper', 'works')) },
      { id: 'flocker', isPast: (state) => stands(state, 'flocker'), card: (now) => bring(now, 'flocker', 'hills') },
      { id: 'follow', isPast: ({ locomotive }) => locomotive, card: ({ state }) => this.#follow(state) },
      { id: 'ticket', isPast: () => false, isDone: ({ hasReadTicket }) => hasReadTicket, card: ({ journal }) => this.#ticket(journal, () => true, 'ticket') },
      { id: 'seat', isPast: () => false, isDone: ({ place }) => place === 'carriage', card: () => ({ id: 'seat', target: { on: 'seat' } }) },
      { id: 'shepherd', isPast: (state) => stands(state, 'shepherd') || has(state, 'peg-drums'), card: (now) => shepherd(now) },
      { id: 'drums', isPast: (state) => has(state, 'peg-drums'), card: ({ state, journal }) => this.#drums(state, journal) },
      { id: 'peg', isPast: isPegOut, card: ({ state }) => this.#peg(state) },
      { id: 'turns', isPast: (state) => has(state, 'undercroft'), isDone: ({ state }) => this.#takeTurns(state), card: ({ state }) => ({ id: 'turns', values: { n: alike(state) } }) },
      // These two are no work, and leave no mark on the card.
      { id: 'change', isPast: (state) => has(state, 'undercroft'), isDone: ({ state }) => this.#hasArrived(state), card: ({ state }) => this.#change(state) },
      { id: 'rest', isPast: (state) => has(state, 'undercroft'), isDone: () => this.#since > LOOK.rest, card: () => ({ id: 'rest', idle: true }) },
    ];
    this.done = new Set([...done].filter((id) => this.#steps.some((step) => step.id === id)));
  }

  /** How many lessons the card has places for. */
  static readonly LESSONS = 10;

  /** How many of them are done. */
  get count(): number {
    return this.#steps.slice(0, Course.LESSONS).filter(({ id }) => this.done.has(id)).length;
  }

  get isOver(): boolean {
    return this.#steps.every(({ id }) => this.done.has(id));
  }

  /** What to show now. Null if there is nothing to say, or no more. */
  update(now: Situation, seconds: number): Card | null {
    const { state } = now;
    this.#watchPegs(state);
    const furthest = this.#steps.findLastIndex((step) => step.isPast(state));
    for (const { id } of this.#steps.slice(0, furthest + 1)) this.done.add(id);
    let step = this.#next();
    if (step?.isDone?.(now)) {
      this.done.add(step.id);
      step = this.#next();
    }
    if (step !== this.#step) {
      this.#step = step;
      this.#since = 0;
      this.#column = null;
      this.#followed = null;
    }
    if (!step) return null;
    if (now.place === 'carriage' && step.id !== 'crank') {
      // The first turns of the crank are still being made.
      if (!state.locomotive) return step.id === 'crimper' ? { id: 'crank' } : null;
      return this.done.has('seat') ? { id: 'back', target: { on: 'seat' }, idle: true } : null;
    }
    if (now.place === 'between' && step.id !== 'crimper') return null;
    this.#since += seconds;
    return step.card(now);
  }

  #next(): Step | null {
    return this.#steps.find(({ id }) => !this.done.has(id)) ?? null;
  }

  #follow(state: ReadonlyState): Card | null {
    this.#followed ??= firstGreen(state);
    if (this.#followed === null) return null;
    return { id: 'follow', target: landOf(state, this.#followed) };
  }

  /** Points at the latest ticket of a kind, and stays with its column. */
  #ticket(journal: Journal, isMeant: (ticket: Journal['tickets'][number] & object) => boolean, id: LessonId, idle = false): Card | null {
    const { tickets, latest } = journal;
    const isHere = (column: number) => tickets[column] != null && tickets[column].scene !== 'bare' && isMeant(tickets[column]);
    if (this.#column === null || !isHere(this.#column)) {
      this.#column = Array.from({ length: PEGS }, (_, back) => (latest - back + PEGS) % PEGS).find(isHere) ?? null;
    }
    return this.#column === null ? null : { id, target: { on: 'ticket', column: this.#column }, idle };
  }

  #drums(state: ReadonlyState, journal: Journal): Card | null {
    const next = nextUnlock(state);
    if (next?.id !== 'peg-drums') return null;
    if (next.price <= state.money) return { id: 'drums', target: { on: 'sheet' } };
    return this.#ticket(journal, ({ repeated }) => repeated, 'repeat', this.#since > LOOK.rest);
  }

  #peg(state: ReadonlyState): Card | null {
    const crimper = state.machines.find(({ kind, strip }) => kind === 'crimper' && strip === MAIN);
    if (!crimper) return null;
    // The next but one, so that it is still ahead when the player gets there.
    this.#column ??= (sectionAt(state, placeOfMachine(state, crimper)) + 2) % PEGS;
    return { id: 'peg', target: { on: 'peg', machine: crimper.id, column: this.#column } };
  }

  /** Remembers which land is the first to come out differently. */
  #watchPegs(state: ReadonlyState): void {
    const pegs = state.machines.map((machine) => ({ machine, key: `${machine.id} ${machine.pegs.map(Number).join('')}` }));
    const all = pegs.map(({ key }) => key).join();
    if (all === this.#pegs) return;
    const changed = pegs.filter(({ machine, key }) => machine.strip === MAIN && !this.#pegs.split(',').includes(key));
    if (this.#pegs !== '' && changed.length > 0) {
      this.#changed = sectionAt(state, Math.max(...changed.map(({ machine }) => placeOfMachine(state, machine)))) + 1;
    }
    this.#pegs = all;
  }

  #takeTurns(state: ReadonlyState): boolean {
    const same = alike(state);
    return same === 0 || (same <= NEARLY.alike && this.#since > NEARLY.after);
  }

  #change(state: ReadonlyState): Card {
    const section = this.#changed ?? 0;
    return { id: 'change', values: { n: secondsToWindow(state, section) }, target: landOf(state, section) };
  }

  #hasArrived(state: ReadonlyState): boolean {
    if (this.#since < LOOK.change) return false;
    return this.#changed === null || placeOfSection(state, this.#changed) > windowPlace(state) + CELLS_PER_SECTION / 2;
  }
}

/** Until the crane holds a machine out, there is something to say about what one sees. */
function bring({ bay, place }: Situation, kind: 'crimper' | 'flocker', meanwhile: 'works' | 'hills'): Card | null {
  if (place === 'carriage') return null;
  return bay === null ? { id: meanwhile } : { id: kind, target: { on: 'bay', strip: MAIN, run: 'stage', bay } };
}

function shepherd({ state, inHand }: Situation): Card | null {
  const next = nextUnlock(state);
  if (has(state, 'shepherd')) {
    if (inHand !== 'shepherd') return machinePrice(state, 'shepherd') > state.money ? { id: 'save', idle: true } : { id: 'shepherd', target: { on: 'rack' } };
    const bay = freeBay(state);
    return { id: 'shepherd', ...(bay !== null && { target: { on: 'bay', strip: MAIN, run: 'stage', bay } }) };
  }
  if (next?.id !== 'shepherd') return null;
  return next.price > state.money ? { id: 'save', target: { on: 'sheet' }, idle: true } : { id: 'fetch', target: { on: 'sheet' } };
}

/** The first free bay of the stage behind the Flocker, for something that stands on grass. */
function freeBay(state: ReadonlyState): number | null {
  const { path } = mainStrip(state);
  const onStage = state.machines.filter(({ strip, run }) => strip === MAIN && run === 'stage');
  const grass = Math.min(...onStage.filter(({ kind }) => kind === 'flocker').map(({ bay }) => bay));
  for (let bay = grass + 1; Number.isFinite(bay) && bayPlace(path, 'stage', bay) !== null && bay < tuning.shed.stageBaysBeforeWindow; bay++) {
    if (!onStage.some((machine) => machine.bay === bay)) return bay;
  }
  return null;
}

function placeOfMachine(state: ReadonlyState, { run, bay }: ReadonlyMachine): number {
  return bayPlace(mainStrip(state).path, run, bay) ?? 0;
}
