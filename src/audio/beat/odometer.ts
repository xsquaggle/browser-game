/** A clock for something that only says how far it has come, and never how fast it is. */
import { BeltClock } from './clock.ts';

/** The speed is measured over this many seconds, because single frames are uneven. */
const WINDOW = 0.2;

export class Odometer {
  readonly #clock = new BeltClock();
  readonly #places: { time: number; cell: number }[] = [];

  constructor(now: number, cell: number) {
    this.#places.push({ time: now, cell });
    this.#clock.follow(now, cell, 0);
  }

  /** Takes one report. Returns true if it was somewhere else a moment ago, such as after a pause. */
  follow(now: number, cell: number): boolean {
    // Two frames can fall into the same moment of audio time.
    if (now <= this.#places.at(-1)!.time) return false;
    this.#places.push({ time: now, cell });
    while (this.#places.length > 2 && this.#places[1]!.time <= now - WINDOW) this.#places.shift();
    const first = this.#places[0]!;
    const jumped = this.#clock.follow(now, cell, (cell - first.cell) / (now - first.time));
    if (jumped) this.#places.splice(0, this.#places.length - 1);
    return jumped;
  }

  /** The last place reported. */
  get cell(): number {
    return this.#places.at(-1)!.cell;
  }

  cellAt(time: number): number {
    return this.#clock.cellAt(time);
  }

  timeOf(cell: number): number {
    return this.#clock.timeOf(cell);
  }

  /** Cells per second. */
  get rate(): number {
    return this.#clock.rate;
  }

  get still(): boolean {
    return this.#clock.still;
  }
}
