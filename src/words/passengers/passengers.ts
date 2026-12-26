import type { Arrival, ReadonlyState, SimEvent } from '../../sim/index.ts';
import { Chatter } from './chatter.ts';
import type { Remark } from './chatter.ts';
import { Hearing } from './hearing.ts';
import { isByNight } from './outlook.ts';

/** From here on, the ending has the word. */
const SILENT: readonly Arrival[] = ['stopping', 'braking', 'letting-go', 'arrived', 'cut'];

/** The passengers. Watches what goes past the window and says something about it now and then. */
export class Passengers {
  /** Nobody speaks while this is set. During the arrival nobody does anyway, because the ending has its own few lines. */
  hushed = false;
  /** The carriage that the player sits in, whose passengers are then the only ones to be heard. Null out in the shed. */
  seat: 'day' | 'night' | null = null;
  #hearing = new Hearing();
  #chatter = new Chatter();

  /** Call once per frame. `seconds` is real time since the last call. Returns what someone says from now on. */
  update(state: ReadonlyState, events: readonly SimEvent[], seconds: number): Remark | null {
    let remark: Remark | null = null;
    const began = events.findLastIndex(({ type }) => type === 'run-began');
    if (began >= 0) {
      // Another shed, and nobody has seen or said anything yet.
      this.#hearing = new Hearing();
      this.#chatter = new Chatter();
      events = events.slice(began + 1);
    }
    const silent = this.hushed || SILENT.includes(state.arrival);
    this.#chatter.wait(seconds);
    this.#hearing.hear(state, events, seconds, (outlook, notice) => {
      const inEarshot = this.seat === null || (this.seat === 'night') === isByNight(notice);
      if (!silent && inEarshot) remark ??= this.#chatter.notice(outlook, notice);
    });
    return remark;
  }
}
