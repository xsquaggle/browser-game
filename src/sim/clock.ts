/** Turns uneven frame times into a whole number of fixed ticks. */
export class FixedClock {
  readonly #secondsPerTick: number;
  readonly #maxTicks: number;
  #owed = 0;

  /**
   * `maxTicks` limits how many ticks one frame may run. Time beyond it is dropped,
   * so a slow machine slows the game down and does not lock up.
   */
  constructor(ticksPerSecond: number, maxTicks = 5) {
    this.#secondsPerTick = 1 / ticksPerSecond;
    this.#maxTicks = maxTicks;
  }

  /** Adds elapsed time and returns how many ticks are now due. */
  push(seconds: number): number {
    this.#owed += Math.max(0, seconds);
    // The epsilon keeps sums such as 3 * (1 / 60) from landing just short of a tick.
    const due = Math.floor(this.#owed / this.#secondsPerTick + 1e-9);
    if (due > this.#maxTicks) {
      this.#owed = 0;
      return this.#maxTicks;
    }
    this.#owed = Math.max(0, this.#owed - due * this.#secondsPerTick);
    return due;
  }

  /** Forgets time that is owed. For a jump to another state. */
  reset(): void {
    this.#owed = 0;
  }

  /** How far the current moment is between the last tick and the next, 0 to 1. */
  get alpha(): number {
    return Math.min(1, this.#owed / this.#secondsPerTick);
  }
}
