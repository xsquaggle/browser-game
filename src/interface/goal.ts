import { stationPartPrice } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { Cord } from './cord.ts';
import { h, press, replay, setClass, setStyle, setText, show } from './dom.ts';
import { price as priceOf } from './figures.ts';
import { nameOf } from './names.ts';
import type { Spot } from './slip-place.ts';
import { drawStation } from './station-picture.ts';

const PARTS = labels.stationParts.length;
/** Seconds for which a string leads to the station once a part of it has been built. */
const TIED_FOR = 10;

/**
 * The station, once a child has asked for it. It is what the whole journey is for, so it is not one
 * more small ticket: it shows all six parts from the start, and what the last of them brings. The
 * station itself rides on the belt, where nobody looks for a building, so a string leads there.
 */
export class Goal {
  readonly root: HTMLButtonElement;
  readonly #picture = h('span', 'picture');
  readonly #count = h('small', 'count n');
  readonly #aim = h('span', 'aim');
  readonly #next = h('b');
  readonly #price = h('span', 'price n');
  /** One for each part. The one being saved for fills up. */
  readonly #places = Array.from({ length: PARTS }, () => h('i'));
  /** From the ticket to the station. */
  readonly cord = new Cord();
  readonly #whereIsIt: () => Spot | null;
  #built = -1;
  #tied = 0;
  /** What is missing for the next part. */
  short = 0;

  /** `whereIsIt` is the station's place on the page, or null if that is not known. */
  constructor(build: () => void, playCue: (name: string) => void, whereIsIt: () => Spot | null) {
    this.#whereIsIt = whereIsIt;
    this.root = press('ticket goal', build, this.#picture, h('span', 'text',
      h('b', 'name', nameOf('station')), this.#count, this.#aim, h('span', 'notches', ...this.#places), this.#next, this.#price));
    this.root.addEventListener('pointerenter', () => playCue('hover'));
    this.root.hidden = true;
  }

  /** Returns whether the next part can be paid. */
  update(state: ReadonlyState, seconds: number): boolean {
    const price = stationPartPrice(state);
    const isNew = this.root.hidden && price !== null;
    show(this.root, price !== null);
    if (price === null) {
      this.cord.untie();
      return false;
    }
    if (isNew) replay(this.root, 'laid');
    const built = state.stationParts;
    if (built !== this.#built) {
      // Not for a station that comes out of a save.
      this.#tied = built === this.#built + 1 && built > 0 ? TIED_FOR : 0;
      this.#built = built;
      this.#picture.replaceChildren(drawStation(built));
      setText(this.#count, fill(labels.shop.stationParts, { n: built }));
      setText(this.#next, labels.stationParts[built]!);
    }
    this.#tied -= seconds;
    this.#lead(built);
    this.short = price - state.money;
    const saved = Math.floor(Math.min(1, state.money / price) * 100);
    for (const [i, place] of this.#places.entries()) {
      setStyle(place, '--filled', `${i < built ? 100 : i === built ? saved : 0}%`);
      setClass(place, 'saving', i === built);
    }
    setText(this.#price, priceOf(price));
    setClass(this.root, 'go', this.short <= 0);
    setClass(this.root, 'far', this.short > 0);
    return this.short <= 0;
  }

  /** Ties the ticket to the station, wherever the belt has taken it. */
  #lead(built: number): void {
    const { left, where } = labels.stationAims;
    const leads = built > 0 && (this.#tied > 0 || this.root.matches(':hover, :focus-visible'));
    setText(this.#aim, leads ? where : left[built]!);
    const to = leads ? this.#whereIsIt() : null;
    if (!to?.visible) return this.cord.untie();
    const { right, top, height } = this.root.getBoundingClientRect();
    this.cord.tie({ x: right, y: top + height / 2 }, to);
  }
}
