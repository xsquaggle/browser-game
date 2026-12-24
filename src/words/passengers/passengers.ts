import type { ReadonlyState, SimEvent } from '../../sim/index.ts';
import { Chatter } from './chatter.ts';
import type { Remark } from './chatter.ts';
import { Hearing } from './hearing.ts';

/** The passengers. Watches what goes past the window and says something about it now and then. */
export class Passengers {
  /** Nobody speaks while this is set. For the ending, which has its own few lines. */
  hushed = false;
  readonly #hearing = new Hearing();
  readonly #chatter = new Chatter();

  /** Call once per frame. `seconds` is real time since the last call. Returns what someone says from now on. */
  update(state: ReadonlyState, events: readonly SimEvent[], seconds: number): Remark | null {
    let remark: Remark | null = null;
    this.#chatter.wait(seconds);
    this.#hearing.hear(state, events, seconds, (outlook, notice) => {
      if (!this.hushed) remark ??= this.#chatter.notice(outlook, notice);
    });
    return remark;
  }
}
