import { tuning } from '../content/tuning.ts';
import { mainStrip, rollShare } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';

/** Seconds between two rounds of the bell once the roll is nearly empty. */
const AGAIN = 4;
const LAST_WARNING = tuning.belt.rollWarningShares[1];

/**
 * When the bell on the roll's stand rings: once when the roll reaches its red mark, and over and over
 * when the strip is about to run out. Its hammer is seen and heard, so both follow this one clock.
 */
export class Bell {
  #rang = -Infinity;
  #strips: ReadonlyState['strips'] | null = null;
  readonly #cues: string[] = [];

  /** Seconds since it last began to ring. `now` is the moment on screen, in seconds. */
  sync(state: ReadonlyState, events: readonly SimEvent[], now: number): number {
    if (state.strips !== this.#strips) this.#rang = -Infinity;
    this.#strips = state.strips;
    const main = mainStrip(state);
    // Read from the state and not from the event, so that it goes on after a save was loaded.
    const nearlyOver = !main.joined && rollShare(state) <= LAST_WARNING;
    if (events.some(({ type }) => type === 'roll-low')) this.#ring('warning', now);
    else if (nearlyOver && main.moved > 0 && now - this.#rang >= AGAIN) this.#ring('alarm', now);
    return now - this.#rang;
  }

  /** The sounds that have come due since the last call. */
  takeCues(): string[] {
    return this.#cues.splice(0);
  }

  #ring(cue: string, now: number): void {
    this.#rang = now;
    this.#cues.push(cue);
  }
}
