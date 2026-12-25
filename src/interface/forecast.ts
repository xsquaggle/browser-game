/**
 * What a change to a machine would bring, worked out by running a copy of the works ahead. The
 * simulation keeps everything it depends on in its state, chance included, so the copy meets the
 * very land that is going to come. That takes a few milliseconds a minute, spread over some frames.
 */
import {
  CELLS_PER_SECTION, MAIN, PEGS, Simulation, TICKS_PER_SECOND, bayPlace, cellCount, mainStrip,
} from '../sim/index.ts';
import type { Command, DeepReadonly, Machine, ReadonlyState, SimState } from '../sim/index.ts';
import { tuning } from '../content/tuning.ts';
import { Journal } from './journal.ts';
import type { Ticket } from './journal.ts';

type ReadonlyMachine = DeepReadonly<Machine>;

/** The last eight tickets of a run ahead, and what a minute pays by then. */
export interface Outlook {
  tickets: readonly (Ticket | null)[];
  perMinute: number;
}

/** An outlook beside that of the works as they would be without the change. */
export interface Comparison extends Outlook {
  gain: number;
}

export interface Option {
  id: string;
  commands: readonly Command[];
}

/** The id of the works without any of the options. */
const BARE = '';
/** Ticks between two looks at the clock. */
const AT_ONCE = 40;
/** After this many ticks of the game, the land that comes has changed enough to look again. */
const FRESH_FOR = 20 * TICKS_PER_SECOND;
/** No run ahead takes longer, however slow the belt. */
const MOST_TICKS = 24_000;

/** How many cells have to pass before a machine's work has shown at the window, and how many to judge it by. */
export function spanOf(state: ReadonlyState, machine: Pick<ReadonlyMachine, 'strip' | 'run' | 'bay'>): { ahead: number; judged: number } {
  const main = mainStrip(state);
  const strip = state.strips.find(({ id }) => id === machine.strip)!;
  const cells = cellCount(main);
  // Land that comes round again is judged by a whole lap, once a lap has carried the change.
  const judged = main.joined ? cells : PEGS * CELLS_PER_SECTION;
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

  constructor(state: ReadonlyState, commands: readonly Command[], span: { ahead: number; judged: number }) {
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
        if (event.type !== 'section-seen' || event.strip !== MAIN) continue;
        this.#paid += event.paid;
        this.#seen += 1;
      }
    }
    return true;
  }

  get outlook(): Outlook {
    const sectionsPerMinute = (mainStrip(this.#simulation.state).speed * 60) / CELLS_PER_SECTION;
    return { tickets: [...this.#journal.tickets], perMinute: this.#seen > 0 ? (this.#paid / this.#seen) * sectionsPerMinute : 0 };
  }
}

/** Compares what one machine could carry. Every option starts from the same moment, so nothing but the option differs. */
export class Forecast {
  readonly #ready = new Map<string, Comparison>();
  #start: ReadonlyState | null = null;
  #key = '';
  #machine = -1;
  #waiting: Option[] = [];
  #running: { id: string; trial: Trial } | null = null;
  #bare: Outlook | null = null;
  /** Counts up with every result, so that a picture of one can be told to be old. */
  serial = 0;

  /** What is known about an option. Null while it is being worked out for the first time. */
  of(id: string): Comparison | null {
    return this.#ready.get(id) ?? null;
  }

  /** The works without any of the options. */
  get bare(): Comparison | null {
    return this.of(BARE);
  }

  /**
   * Call once per frame for as long as somebody looks. Spends about `milliseconds`, and starts with the option `first`.
   * `bare` are the commands that take away what the machine has now.
   */
  update(state: ReadonlyState, machine: ReadonlyMachine, bare: readonly Command[], options: readonly Option[], first: string | null, milliseconds: number): void {
    const key = keyOf(state, options);
    if (machine.id !== this.#machine) this.#ready.clear();
    if (machine.id !== this.#machine || key !== this.#key || state.tick < this.#start!.tick || state.tick > this.#start!.tick + FRESH_FOR) {
      this.#machine = machine.id;
      this.#key = key;
      this.#start = structuredClone(state) as ReadonlyState;
      this.#waiting = [{ id: BARE, commands: bare }, ...options];
      this.#running = null;
      this.#bare = null;
    }
    const end = performance.now() + milliseconds;
    while (this.#running || this.#waiting.length > 0) {
      if (!this.#running) {
        // Everything is compared with the bare machine, so that comes before what was asked for.
        const next = this.#bare ? Math.max(0, this.#waiting.findIndex(({ id }) => id === first)) : 0;
        const [{ id, commands }] = this.#waiting.splice(next, 1) as [Option];
        this.#running = { id, trial: new Trial(this.#start!, commands, spanOf(this.#start!, machine)) };
      }
      const { id, trial } = this.#running;
      if (!trial.run(() => performance.now() >= end)) return;
      this.#running = null;
      const { outlook } = trial;
      this.#bare ??= outlook;
      this.#ready.set(id, compare(outlook, this.#bare));
      this.serial++;
    }
  }
}

function compare({ tickets, perMinute }: Outlook, bare: Outlook): Comparison {
  return {
    perMinute,
    gain: perMinute - bare.perMinute,
    tickets: tickets.map((ticket, i) => ticket && { ...ticket, change: ticket.paid - (bare.tickets[i]?.paid ?? 0) }),
  };
}

/** Everything that the player can change about the works. */
function keyOf({ machines, regulator, levels, unlocked }: ReadonlyState, options: readonly Option[]): string {
  return JSON.stringify([
    regulator, levels, unlocked.length, options.map(({ id }) => id),
    machines.map(({ id, run, bay, pegs, fitting, feels }) => [id, run, bay, pegs.map(Number).join(''), fitting, feels]),
  ]);
}
