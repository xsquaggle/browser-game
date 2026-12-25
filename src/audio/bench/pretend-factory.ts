/**
 * A stand-in for the simulation, for the listening room and the sound checks. It makes
 * the state and events that sound depends on, with any machines at any speed, and has no
 * rules: nothing is bought, planted or paid for.
 */
import { manifest } from '../../content/manifest.ts';
import { CELLS_PER_SECTION, MAIN, MOUNTAINS, TICKS_PER_SECOND, bayPlace, createState, createStrip } from '../../sim/index.ts';
import type { SimEvent, SimState, StripPath } from '../../sim/index.ts';

export interface PretendMachine {
  kind: string;
  /** Cells it needs to be ready again. */
  pace: number;
  /** Which of the eight sections it works on. */
  pegs: readonly boolean[];
  /** What it carries. A feeler here holds it back wherever a peg is off. */
  fitting?: string;
  /** Cells of work that it has saved up, which a flywheel is heard by. 1 if not given. */
  charge?: number;
}

export interface Settings {
  /** Sections per minute. */
  speed: number;
  machines: readonly PretendMachine[];
  undercroft: boolean;
  spliced: boolean;
  mountains: boolean;
  /** The locomotive turns the belt, and not the crank. */
  locomotive: boolean;
}

export const ALL_PEGS = Array.from({ length: CELLS_PER_SECTION }, () => true);
const BAYS_PER_RUN = 10;

export class PretendFactory {
  readonly settings: Settings = { speed: 0, machines: [], undercroft: false, spliced: false, mountains: false, locomotive: false };
  readonly state: SimState = createState();
  #owed = 0;
  /** Events for the next call of advance(). */
  #happened: SimEvent[] = [];
  #readyAt = new Map<number, number>();
  #shape = '';

  constructor(settings: Partial<Settings> = {}) {
    this.change(settings);
  }

  change(settings: Partial<Settings>): void {
    Object.assign(this.settings, settings);
    const { undercroft, spliced, mountains, machines, speed } = this.settings;

    const shape = `${undercroft} ${mountains}`;
    if (shape !== this.#shape) {
      const steps = this.state.strips[0]?.steps ?? 0;
      this.#shape = shape;
      this.state.strips = [createStrip({ id: MAIN, path: path(0, undercroft), speed: 0, roll: 1e6 })];
      if (mountains) this.state.strips.push(createStrip({ id: MOUNTAINS, path: path(-12, false), speed: 0, roll: 0 }));
      this.state.strips[0]!.steps = steps;
    }
    const main = this.state.strips[0]!;
    if (spliced && !main.joined) {
      this.state.splicedAt = main.steps;
      this.#happened.push({ type: 'spliced' });
    }
    const cellsPerSecond = (speed * CELLS_PER_SECTION) / 60;
    this.state.strips.forEach((strip, i) => {
      strip.speed = i === 0 ? cellsPerSecond : cellsPerSecond / 4;
      strip.joined = spliced;
    });
    this.state.locomotive = this.settings.locomotive;
    // Nothing stops a loop but the station.
    this.state.arrival = spliced && speed === 0 ? 'arrived' : 'running';
    this.state.machines = machines.map(({ kind, pegs, fitting, charge }, i) => ({
      id: i + 1,
      kind,
      strip: MAIN,
      run: i < BAYS_PER_RUN || !undercroft ? 'stage' : 'floor',
      bay: i % BAYS_PER_RUN,
      given: false,
      fitting: fitting ?? null,
      feels: 'clear',
      pegs: [...pegs],
      charge: charge ?? 1,
      lift: 0,
      struckAt: 0,
    }));
  }

  /** Lets time pass. Returns what happened, and how far it is into the next tick. */
  advance(seconds: number): { events: SimEvent[]; alpha: number } {
    const events = this.#happened;
    this.#happened = [];
    this.#owed += seconds * TICKS_PER_SECOND;
    for (; this.#owed >= 1; this.#owed--) this.#tick(events);
    return { events, alpha: this.#owed };
  }

  #tick(events: SimEvent[]): void {
    this.state.tick++;
    for (const strip of this.state.strips) {
      strip.moved = strip.speed / TICKS_PER_SECOND;
      strip.phase += strip.moved;
      while (strip.phase >= 1) {
        strip.phase--;
        strip.steps++;
        if (strip.id === MAIN) this.#beat(strip.steps, strip.path, events);
      }
    }
  }

  #beat(step: number, stripPath: StripPath, events: SimEvent[]): void {
    this.state.machines.forEach((machine, i) => {
      const { pace, pegs } = this.settings.machines[i]!;
      const place = bayPlace(stripPath, machine.run, machine.bay) ?? 0;
      const on = pegs[Math.floor(step / CELLS_PER_SECTION) % pegs.length];
      const ready = step >= (this.#readyAt.get(machine.id) ?? 0);
      if (on && ready) this.#readyAt.set(machine.id, step + pace);
      const outcome = !on ? (machine.fitting === 'feeler' ? 'held' : 'off') : ready ? 'struck' : 'busy';
      events.push({ type: 'machine-beat', outcome, took: outcome === 'struck', machineId: machine.id, kind: machine.kind, strip: MAIN, run: machine.run, bay: machine.bay, place, step });
    });
  }
}

function path(z: number, undercroft: boolean): StripPath {
  const wheel = (id: string) => ({ id, kind: 'wheel', sections: 4, turn: -180 }) as const;
  const run = (id: string) => ({ id, kind: 'run', sections: BAYS_PER_RUN }) as const;
  // The lower storey only has to exist here. Its exact place in the shed does not matter to the ear.
  const pieces = undercroft
    ? [run('stage'), wheel('right'), run('ceiling'), wheel('left'), run('floor'), wheel('low-right'), run('return'), wheel('low-left')]
    : [run('stage'), wheel('right'), run('home'), wheel('left')];
  return { x: -20, y: 0, z, pieces };
}

/** One machine of each kind, then a second and a third, up to `count`. */
export function crew(count: number): PretendMachine[] {
  const kinds: readonly [kind: string, pace: number][] = [
    ['crimper', 2],
    ['planter', 1],
    ['flocker', 2],
    ['shepherd', 4],
    ['village-press', 8],
    ['weather-loft', 1],
    ['shaker', 4],
  ];
  return Array.from({ length: count }, (_, i) => {
    const [kind, pace] = kinds[i % kinds.length]!;
    // Rows of the same kind take turns, which is what a player would compose.
    const pegs = ALL_PEGS.map((_, peg) => i < kinds.length || (peg + i) % 2 === 0);
    return { kind, pace, pegs };
  });
}

const FITTINGS = manifest
  .filter(({ kind }) => kind === 'fitting')
  .map(({ id, design }) => ({ id, ...(design as { fits: readonly string[]; savesUpSections?: number }) }));

/** The same machines, each with a fitting that it can carry, taking turns. Flywheels are full. */
export function fitted(machines: readonly PretendMachine[]): PretendMachine[] {
  return machines.map((machine, i) => {
    const possible = FITTINGS.filter(({ fits }) => fits.includes(machine.kind));
    const { id, savesUpSections = 0 } = possible[i % possible.length]!;
    return { ...machine, fitting: id, charge: Math.max(1, savesUpSections * CELLS_PER_SECTION) };
  });
}
