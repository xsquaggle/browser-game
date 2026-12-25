/**
 * Follows the belt and answers one question both ways: where is the belt at a given
 * moment of audio time, and when will it reach a given cell?
 *
 * The simulation reports the belt's place once per frame, at uneven moments. Sound
 * needs to be scheduled ahead and on time, so this clock runs smoothly by itself and
 * is only nudged towards what the simulation says.
 */

/** Seconds over which the tempo glides to a new belt speed. */
const GLIDE = 0.15;
/** Share of the remaining error that is corrected per second. */
const PULL = 5;
/** An error larger than this many cells is a jump, such as a loaded save. */
const JUMP = 2;
/** Below this many cells per second the belt counts as standing still. */
const STILL = 0.05;

export class BeltClock {
  #time = 0;
  #cell = 0;
  /** Glided belt speed, before correction. */
  #glided = 0;
  /** Cells per second in use, corrected towards the simulation. */
  #rate = 0;
  #started = false;

  /**
   * Takes one report: at audio time `now`, the belt is at `cell` and moves at `speed`
   * cells per second. Returns true if the belt jumped, so that anything already
   * planned must be dropped.
   */
  follow(now: number, cell: number, speed: number): boolean {
    const elapsed = Math.max(0, now - this.#time);
    const expected = this.cellAt(now);
    const error = cell - expected;
    const jumped = !this.#started || Math.abs(error) > JUMP;

    if (jumped) {
      this.#glided = speed;
      this.#cell = cell;
      this.#rate = speed;
      this.#started = true;
    } else {
      // A stop is taken at once. A glide would let the belt drift past where it stands.
      this.#glided = speed === 0 ? 0 : speed + (this.#glided - speed) * Math.exp(-elapsed / GLIDE);
      this.#cell = expected;
      this.#rate = Math.max(0, this.#glided + error * PULL);
    }
    this.#time = Math.max(now, this.#time);
    return jumped;
  }

  cellAt(time: number): number {
    return this.#cell + this.#rate * (time - this.#time);
  }

  /** Audio time at which the belt reaches `cell`. Infinity if it is standing still short of it. */
  timeOf(cell: number): number {
    const ahead = cell - this.#cell;
    if (ahead <= 0 && this.#rate < STILL) return this.#time;
    return this.#rate < STILL ? Infinity : this.#time + ahead / this.#rate;
  }

  /** Cells per second. */
  get rate(): number {
    return this.#rate;
  }

  get still(): boolean {
    return this.#rate < STILL;
  }
}

/** The cell of one belt that passes at the moment when another belt reaches `cell`. */
export function sameMoment(cell: number, on: BeltClock, other: BeltClock, now: number): number {
  const time = on.timeOf(cell);
  // A belt that has just stopped short of the cell never reaches it. Its last blow falls now.
  return Math.round(other.cellAt(Number.isFinite(time) ? time : now));
}
