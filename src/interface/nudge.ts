import { setClass } from './dom.ts';

/** An improvement that can be bought, as the ticket that offers it. */
export interface Step {
  /** Its name and its level, because the next level is another step. */
  key: string;
  price: number;
  ticket: HTMLElement;
}

/** A step is next to nothing if this many seconds of fares pay for it. */
const PAID_IN = 10;
/** Seconds for which each step may ask. After that the player has seen it, and does not want it. */
const ASKS_FOR = 30;

/** Picks out an improvement that costs next to nothing, or nobody finds it between the large ones. */
export class Nudge {
  readonly #left = new Map<string, number>();
  #marked: HTMLElement | null = null;

  /** `rate` is in coins a minute. `quiet` while something else asks, or nobody can see it. Returns whether a step asks. */
  update(steps: readonly Step[], { money, rate, seconds, quiet }: { money: number; rate: number; seconds: number; quiet: boolean }): boolean {
    const step = quiet ? undefined : steps.find(({ key, price }) => price <= money && price <= (rate / 60) * PAID_IN && this.#leftOf(key) > 0);
    if (step) this.#left.set(step.key, this.#leftOf(step.key) - seconds);
    const ticket = step?.ticket ?? null;
    if (ticket !== this.#marked) {
      if (this.#marked) setClass(this.#marked, 'nudge', false);
      if (ticket) setClass(ticket, 'nudge', true);
      this.#marked = ticket;
    }
    return ticket !== null;
  }

  #leftOf(key: string): number {
    return this.#left.get(key) ?? ASKS_FOR;
  }

  /** Another game. */
  forget(): void {
    this.#left.clear();
  }
}
