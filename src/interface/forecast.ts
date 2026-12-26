/**
 * What a change to a machine would bring, worked out by running a copy of the works ahead. The
 * simulation keeps everything it depends on in its state, chance included, so the copy meets the
 * very land that is going to come. That takes a few milliseconds a minute, spread over some frames.
 */
import {
  CELLS_PER_SECTION, MAIN, PEGS, Simulation, TICKS_PER_SECOND, bayPlace, cellCount, mainStrip,
} from '../sim/index.ts';
import type { Command, Machine, ReadonlyState, SimState } from '../sim/index.ts';
import { tuning } from '../content/tuning.ts';
import { Journal } from './journal.ts';
import type { Ticket } from './journal.ts';

/** The last eight tickets of a run ahead, by day and by night, and what a minute pays by then. */
export interface Outlook {
  tickets: readonly (Ticket | null)[];
  nights: readonly (Ticket | null)[];
  perMinute: number;
}

/** An outlook beside that of the works as they are, without the change. */
export interface Comparison extends Outlook {
  gain: number;
}

export function isWorthSaying({ gain, perMinute }: Comparison): boolean {
  return Math.abs(gain) > NOTICED * Math.max(1, perMinute);
}

export interface Option {
  id: string;
  commands: readonly Command[];
}

/** The id of the works as they are. */
const AS_IT_IS = '';
/** Ticks between two looks at the clock. */
const AT_ONCE = 40;
/** After this many ticks of the game, the land that comes has changed enough to look again. */
const FRESH_FOR = 20 * TICKS_PER_SECOND;
/** Of a frame, for running ahead while somebody looks. */
export const MILLISECONDS = 3;
/** Less than this share of all fares is no difference that anybody could plan with. */
const NOTICED = 0.005;
/** With pegs that fall on another place in each lap, one lap can be worth twice what the next one is. */
const LAPS_JUDGED = 2;
/** No run ahead takes longer, however slow the belt. */
const MOST_TICKS = 24_000;

export type Place = Pick<Machine, 'strip' | 'run' | 'bay'>;
interface Span {
  ahead: number;
  judged: number;
}

/** How many cells have to pass before the work of all these machines has shown at the window, and how many to judge it by. */
export function spanOf(state: ReadonlyState, machines: readonly Place[]): Span {
  const spans = machines.map((machine) => spanOfOne(state, machine));
  return { ahead: Math.max(...spans.map(({ ahead }) => ahead)), judged: Math.max(...spans.map(({ judged }) => judged)) };
}

function spanOfOne(state: ReadonlyState, machine: Place): Span {
  const main = mainStrip(state);
  const strip = state.strips.find(({ id }) => id === machine.strip)!;
  const cells = cellCount(main);
  // Land that comes round again is judged by whole laps, once a lap has carried the change.
  const judged = main.joined ? cells * LAPS_JUDGED : PEGS * CELLS_PER_SECTION;
  if (strip.id !== MAIN) {
    // Mountains count as a whole, so all of them have to pass the machine first.
    const share = main.moved > 0 ? strip.moved / main.moved : 1;
    return { ahead: Math.ceil(cellCount(strip) / Math.max(0.05, share)), judged };
  }
  const window = bayPlace(main.path, 'stage', tuning.shed.windowBay - 1)!;
  const way = window - (bayPlace(main.path, machine.run, machine.bay) ?? 0);
  return { ahead: main.joined ? ((way + cells) % cells) + cells : Math.max(0, way) + CELLS_PER_SECTION, judged };
}

/** One copy of the works on its way into the future. */
export class Trial {
  readonly #simulation: Simulation;
  readonly #journal = new Journal();
  /** Cells of the window's strip that are still to pass before the judging starts, and before it ends. */
  readonly #from: number;
  readonly #to: number;
  #ticks = 0;
  #paid = 0;
  #seen = 0;

  constructor(state: ReadonlyState, commands: readonly Command[], span: Span) {
    const copy = structuredClone(state) as SimState;
    // Nobody has to pay for a look, and the roll must not run out in the middle of it.
    copy.money = 1e12;
    const main = copy.strips.find(({ id }) => id === MAIN)!;
    if (!main.joined) main.roll += Math.ceil((span.ahead + span.judged) / CELLS_PER_SECTION + 2) * CELLS_PER_SECTION * 4;
    this.#from = main.steps + span.ahead;
    this.#to = this.#from + span.judged;
    this.#simulation = new Simulation(copy);
    for (const command of commands) this.#simulation.dispatch(command);
    this.#simulation.takeEvents();
    this.#journal.update(copy, []);
  }

  /** Goes on until `isEnough` says so. Returns true once there is an outlook. */
  run(isEnough: () => boolean): boolean {
    const { state } = this.#simulation;
    const main = mainStrip(state);
    while (main.steps < this.#to && this.#ticks < MOST_TICKS) {
      if (this.#ticks % AT_ONCE === 0 && isEnough()) return false;
      this.#ticks++;
      this.#simulation.step();
      const events = this.#simulation.takeEvents();
      this.#journal.update(state, events);
      if (main.steps <= this.#from) continue;
      for (const event of events) {
        if (event.type === 'night-seen') this.#paid += event.paid;
        if (event.type !== 'section-seen' || event.strip !== MAIN) continue;
        this.#paid += event.paid;
        this.#seen += 1;
      }
    }
    return true;
  }

  get outlook(): Outlook {
    const sectionsPerMinute = (mainStrip(this.#simulation.state).speed * 60) / CELLS_PER_SECTION;
    const { tickets, nights } = this.#journal;
    return { tickets: [...tickets], nights: [...nights], perMinute: this.#seen > 0 ? (this.#paid / this.#seen) * sectionsPerMinute : 0 };
  }
}

/** Compares what could be done to some machines. Every option starts from the same moment, so nothing but the option differs. */
export class Forecast {
  readonly #ready = new Map<string, Comparison>();
  #start: ReadonlyState | null = null;
  #key = '';
  #about = '';
  #waiting: Option[] = [];
  #running: { id: string; trial: Trial } | null = null;
  #asItIs: Outlook | null = null;
  /** Counts up with every result, so that a picture of one can be told to be old. */
  serial = 0;

  /** What is known about an option. Null while it is being worked out for the first time. */
  of(id: string): Comparison | null {
    return this.#ready.get(id) ?? null;
  }

  /** Whether everything asked for has been worked out. */
  get isDone(): boolean {
    return this.#running === null && this.#waiting.length === 0;
  }

  /** The works if nothing is changed. */
  get asItIs(): Comparison | null {
    return this.of(AS_IT_IS);
  }

  /**
   * Call once per frame for as long as somebody looks. Spends about `milliseconds`, and starts with the option `first`.
   * `about` names what is being compared, and `machines` are those whose work would change.
   */
  update(state: ReadonlyState, about: string, machines: readonly Place[], options: readonly Option[], first: string | null, milliseconds: number): void {
    const key = keyOf(state, options);
    if (about !== this.#about) this.#ready.clear();
    if (about !== this.#about || key !== this.#key || state.tick < this.#start!.tick || state.tick > this.#start!.tick + FRESH_FOR) {
      this.#about = about;
      this.#key = key;
      this.#start = structuredClone(state) as ReadonlyState;
      this.#waiting = [{ id: AS_IT_IS, commands: [] }, ...options];
      this.#running = null;
      this.#asItIs = null;
    }
    const end = performance.now() + milliseconds;
    while (this.#running || this.#waiting.length > 0) {
      if (!this.#running) {
        // Everything is compared with the works as they are, so that comes before what was asked for.
        const next = this.#asItIs ? Math.max(0, this.#waiting.findIndex(({ id }) => id === first)) : 0;
        const [{ id, commands }] = this.#waiting.splice(next, 1) as [Option];
        this.#running = { id, trial: new Trial(this.#start!, commands, spanOf(this.#start!, machines)) };
      }
      const { id, trial } = this.#running;
      if (!trial.run(() => performance.now() >= end)) return;
      this.#running = null;
      const { outlook } = trial;
      this.#asItIs ??= outlook;
      this.#ready.set(id, compare(outlook, this.#asItIs));
      this.serial++;
    }
  }
}

function compare({ tickets, nights, perMinute }: Outlook, asItIs: Outlook): Comparison {
  const against = (before: Outlook['tickets']) => (ticket: Ticket | null, i: number) => ticket && { ...ticket, change: ticket.paid - (before[i]?.paid ?? 0) };
  return {
    perMinute,
    gain: perMinute - asItIs.perMinute,
    tickets: tickets.map(against(asItIs.tickets)),
    nights: nights.map(against(asItIs.nights)),
  };
}

const keyOf = (state: ReadonlyState, options: readonly Option[]): string => `${options.map(({ id }) => id)} ${worksOf(state)}`;

/** Everything that the player can change about the works, in a word that changes with it. */
export function worksOf({ machines, regulator, levels, unlocked, shafts, night }: ReadonlyState): string {
  return JSON.stringify([
    regulator, levels, unlocked.length, night, Object.values(shafts).map(({ setFast }) => Number(setFast)),
    machines.map(({ id, run, bay, pegs, fitting, feels }) => [id, run, bay, pegs.map(Number).join(''), fitting, feels]),
  ]);
}
