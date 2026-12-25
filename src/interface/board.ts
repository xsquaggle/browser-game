import { mainStrip, rollShare, steam } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { h, setAttribute, setClass, setText, show } from './dom.ts';
import { fine, percent, pounds } from './figures.ts';
import type { Journal } from './journal.ts';
import { fill, labels } from '../words/index.ts';

/** Change in the rate, as a share, from which an arrow is worth showing. */
const NOTABLE = 0.08;

/** The board of standing facts in the top left corner. Each appears once it matters. */
export class Board {
  readonly root: HTMLElement;
  readonly #fares = h('b', 'n');
  readonly #rate = h('b', 'n');
  readonly #arrow = h('i', 'arrow');
  readonly #notches = h('span', 'notches');
  readonly #roll = h('b', 'n');
  readonly #cells;
  /** The number on show runs after the real one, so that money is seen to arrive. */
  #shown = 0;
  /** The rate after each of the last tickets, latest last. */
  #rates: number[] = [];
  #serial = 0;

  constructor() {
    this.#cells = {
      rate: h('div', 'cell', h('small', '', labels.board.perMinute), h('span', 'pair', this.#rate, this.#arrow)),
      steam: h('div', 'cell', h('small', '', labels.board.steam), h('span', 'pair', this.#notches)),
      roll: h('div', 'cell', h('small', '', labels.board.roll), this.#roll),
    };
    const { rate, steam, roll } = this.#cells;
    this.root = h('section', 'board sheet', h('div', 'cell main', h('small', '', labels.board.fares), this.#fares), rate, steam, roll);
    this.root.hidden = true;
  }

  /** `wanted` is the steam that the machine in the player's hand would draw. */
  update(state: ReadonlyState, journal: Journal, seconds: number, wanted = 0): void {
    const main = mainStrip(state);
    // Nothing is on screen until passengers have paid for the first time.
    show(this.root, state.money > 0 || state.machines.length > 0);

    const gap = state.money - this.#shown;
    // Spending shows at once. Earning counts up, and catches up within about a third of a second.
    this.#shown = gap < 0 || gap < 0.5 ? state.money : this.#shown + gap * Math.min(1, seconds * 9);
    setText(this.#fares, pounds(this.#shown));

    show(this.#cells.rate, state.locomotive);
    const rate = journal.rate(state);
    setText(this.#rate, fill(labels.units.money, { n: fine(rate) }));
    this.#follow(journal, rate);

    const { used, available } = steam(state);
    // The first machine that lacks steam brings the gauge out.
    show(this.#cells.steam, state.locomotive && (state.unlocked.length > 2 || available - used < 1));
    this.#showSteam(used, available, wanted);

    show(this.#cells.roll, !main.joined && rollShare(state) <= 0.25);
    setText(this.#roll, percent(rollShare(state)));
  }

  /** Points up or down while the rate differs from what it was one round of the pegs ago. */
  #follow(journal: Journal, rate: number): void {
    const serial = journal.tickets[journal.latest]?.serial ?? 0;
    if (serial < this.#serial) this.#rates = [];
    if (serial !== this.#serial) this.#rates = [...this.#rates, rate].slice(-9);
    this.#serial = serial;
    const before = this.#rates.length === 9 ? this.#rates[0]! : rate;
    const change = before > 0 ? rate / before - 1 : 0;
    setClass(this.#arrow, 'up', change > NOTABLE);
    setClass(this.#arrow, 'down', change < -NOTABLE);
  }

  /** One notch for every unit of steam, filled by what draws on it. Those that are `wanted` are dashed. */
  #showSteam(used: number, available: number, wanted: number): void {
    while (this.#notches.childElementCount > available) this.#notches.lastElementChild!.remove();
    while (this.#notches.childElementCount < available) this.#notches.append(h('i'));
    setAttribute(this.#notches, 'style', `width:${Math.min(available, 12) * 0.84}rem`);
    for (const [i, notch] of [...this.#notches.children].entries()) {
      const filled = Math.max(0, Math.min(1, used - i));
      setAttribute(notch, 'style', `--filled:${Math.round(filled * 100)}%`);
      setClass(notch, 'wanted', i >= used && i < used + wanted);
    }
    setAttribute(this.#notches, 'title', fill(labels.board.steamUsed, { used: +used.toFixed(1), n: available }));
  }
}
