/**
 * Looks for the one place in the works where a part, or a fast shaft, would help the most. It does a
 * little of that in every frame, so that nobody has to open every label to find out.
 */
import { MAIN, SHAFT_RUNS, TICKS_PER_SECOND, fastRuns, fittingsFor } from '../sim/index.ts';
import type { ReadonlyState, ShaftRun } from '../sim/index.ts';
import { Forecast, worksOf } from './forecast.ts';
import type { Option, Place } from './forecast.ts';
import { optionsOf, partOf } from './options.ts';

/** A part for a machine, or the lever of a run. */
export interface Find {
  /** The machine's id, or the run's. */
  readonly place: number | ShaftRun;
  /** Null for a lever. */
  readonly part: string | null;
  /** Coins a minute. */
  readonly gain: number;
}

/** Something to look at in a round. */
interface Candidate {
  place: Find['place'];
  machines: readonly Place[];
  options: readonly Option[];
}

/** Of a frame, for looking around. */
const MILLISECONDS = 1;
/** From this share of all fares on, a gain is worth pointing at. Once pointed at, it may fall to the second. */
const WORTH = { first: 0.05, still: 0.03 };
/** Something else has to be better by this much, or the hint would wander between two places. */
const CLEARLY_BETTER = 1.5;
/** Minutes in which it has to pay for itself. */
const PAID_IN = 5;
/** Ticks of peace between two rounds. */
const APART = 10 * TICKS_PER_SECOND;
/** So many rounds go into a figure, because what comes round differs from lap to lap. */
const ROUNDS = 4;

export class Scout {
  readonly #forecast = new Forecast();
  /** What is still to be looked at in this round. */
  #waiting: Candidate[] = [];
  #best: Find | null = null;
  /** What is pointed at, as this round found it. */
  #again: Find | null = null;
  /** What each find has been worth in the rounds since the works were last changed. */
  readonly #known = new Map<string, { gain: number; rounds: number }>();
  #works = '';
  #tick = 0;
  #next = 0;
  find: Find | null = null;

  /** Call once per frame, unless something else is being worked out. */
  update(state: ReadonlyState, milliseconds = MILLISECONDS): void {
    // Another game, with other machines under the same numbers.
    if (state.tick < this.#tick) this.find = null;
    const works = worksOf(state);
    if (works !== this.#works || state.tick < this.#tick) {
      this.#works = works;
      this.#known.clear();
      this.#begin(state);
    }
    this.#tick = state.tick;
    const { find } = this;
    if (find && !candidates(state).some((candidate) => isAbout(candidate, find) && priceOf(state, find) <= state.money)) this.find = null;
    const candidate = this.#waiting[0];
    if (!candidate) {
      if (state.tick >= this.#next) this.#begin(state);
      return;
    }
    const { place, machines, options } = candidate;
    this.#forecast.update(state, String(place), machines, options, null, milliseconds);
    if (!this.#forecast.isDone) return;
    for (const { id } of options) {
      const { gain, perMinute } = this.#forecast.of(id)!;
      const part = typeof place === 'number' ? partOf(id) : null;
      this.#weigh(state, { place, part, gain: this.#average(`${place} ${id}`, gain) }, perMinute - gain);
    }
    this.#waiting.shift();
    if (this.#waiting.length > 0) return;
    this.find = this.#again && (this.#best?.gain ?? 0) < this.#again.gain * CLEARLY_BETTER ? this.#again : this.#best;
    this.#next = state.tick + APART;
  }

  #begin(state: ReadonlyState): void {
    this.#best = this.#again = null;
    this.#next = state.tick + APART;
    this.#waiting = candidates(state);
  }

  #average(key: string, gain: number): number {
    const before = this.#known.get(key) ?? { gain, rounds: 0 };
    const rounds = Math.min(ROUNDS, before.rounds + 1);
    const now = { gain: before.gain + (gain - before.gain) / rounds, rounds };
    this.#known.set(key, now);
    return now.gain;
  }

  #weigh(state: ReadonlyState, found: Find, perMinute: number): void {
    const price = priceOf(state, found);
    if (price > state.money || found.gain * PAID_IN < price) return;
    const { find } = this;
    const isAgain = find !== null && find.place === found.place && find.part === found.part;
    if (isAgain && found.gain >= perMinute * WORTH.still && found.gain > (this.#again?.gain ?? 0)) this.#again = found;
    if (found.gain >= perMinute * WORTH.first && found.gain > (this.#best?.gain ?? 0)) this.#best = found;
  }
}

/** Machines that carry nothing yet, and shafts that could go fast. Whoever has chosen one has thought about it. */
function candidates(state: ReadonlyState): Candidate[] {
  const bare = state.machines.filter(({ fitting }) => fitting === null).map((machine): Candidate => ({
    place: machine.id, machines: [machine], options: optionsOf(machine, fittingsFor(state, machine.kind).filter(({ needs }) => needs === null)),
  }));
  const { used, available } = fastRuns(state);
  const slow = used < available ? SHAFT_RUNS.filter((run) => !state.shafts[run].setFast) : [];
  const levers = slow.map((run): Candidate => ({
    place: run,
    machines: state.machines.filter((machine) => machine.strip === MAIN && machine.run === run),
    options: [{ id: run, commands: [{ type: 'set-shaft', run, fast: true }] }],
  }));
  return [...bare, ...levers].filter(({ machines, options }) => machines.length > 0 && options.length > 0);
}

function isAbout({ place, options }: Candidate, find: Find): boolean {
  return place === find.place && (find.part === null || options.some(({ id }) => partOf(id) === find.part));
}

function priceOf(state: ReadonlyState, { place, part }: Find): number {
  if (part === null) return 0;
  const { kind } = state.machines.find(({ id }) => id === place)!;
  return fittingsFor(state, kind).find(({ id }) => id === part)!.price;
}
