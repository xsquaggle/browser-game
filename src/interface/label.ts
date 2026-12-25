import { machinePrice, machineRefund, upgradeLevel } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { h, press, setAttribute, setClass, setText, show } from './dom.ts';
import { coins, percent } from './figures.ts';
import type { Journal } from './journal.ts';
import { placeable } from './machines.ts';
import { fill, labels } from '../words/index.ts';
import { bayName, nameOf } from './names.ts';

const text = labels.machineLabel;

export interface LabelLink {
  /** Where a machine is on the page, or null if that is not known. */
  machineOnScreen(id: number): { x: number; y: number; visible: boolean } | null;
  move(machineId: number): void;
  sell(machineId: number): void;
  another(kind: string): void;
  shift(machineId: number, by: 1 | -1): void;
  setAll(machineId: number, on: boolean): void;
  close(): void;
}

/** The luggage label of the machine that was clicked, tied to it with a string. */
export class MachineLabel {
  readonly root: HTMLElement;
  /** The string. It lies over the whole page, behind all paper. */
  readonly string: SVGSVGElement;
  readonly #link: LabelLink;
  readonly #title = h('h2');
  readonly #where = h('small', 'where');
  readonly #pace = h('dd', 'n');
  readonly #missed = h('dd', 'n');
  readonly #steam = h('dd', 'n');
  readonly #sell = h('span');
  readonly #another = h('span', 'n');
  readonly #anotherButton: HTMLButtonElement;
  readonly #tools: HTMLElement;
  readonly #line: SVGPathElement;
  #shown: { id: number; kind: string } | null = null;

  constructor(link: LabelLink) {
    this.#link = link;
    const act = (does: (shown: { id: number; kind: string }) => void) => () => {
      if (this.#shown) does(this.#shown);
    };
    this.#anotherButton = press('ticket plain', act(({ kind }) => link.another(kind)), this.#another, h('kbd', '', 'V'));
    this.#tools = h('div', 'peg-tools',
      press('tool', act(({ id }) => link.shift(id, -1)), h('i', 'left')),
      press('tool', act(({ id }) => link.shift(id, 1)), h('i', 'right')),
      press('tool words', act(({ id }) => link.setAll(id, true)), labels.pegs.allIn),
      press('tool words', act(({ id }) => link.setAll(id, false)), labels.pegs.allOut),
    );
    this.#tools.children[0]!.setAttribute('aria-label', labels.pegs.earlier);
    this.#tools.children[1]!.setAttribute('aria-label', labels.pegs.later);
    const facts = h('dl', '',
      h('dt', '', text.pace), this.#pace,
      h('dt', '', text.missed), this.#missed,
      h('dt', '', text.steam), this.#steam,
    );
    const buttons = h('div', 'buttons',
      press('ticket plain', act(({ id }) => link.move(id)), text.move, h('kbd', '', 'M')),
      press('ticket plain', act(({ id }) => link.sell(id)), this.#sell, h('kbd', '', 'X')),
      this.#anotherButton,
    );
    this.root = h('section', 'label', h('div', 'label-paper', this.#title, this.#where, facts, this.#tools, buttons), h('i', 'eyelet'));
    this.root.hidden = true;

    this.string = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.string.setAttribute('class', 'string');
    this.#line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    this.string.append(this.#line);
  }

  update(state: ReadonlyState, journal: Journal, machineId: number | null): void {
    const machine = machineId === null ? undefined : state.machines.find(({ id }) => id === machineId);
    this.#shown = machine ? { id: machine.id, kind: machine.kind } : null;
    show(this.root, machine !== undefined);
    setAttribute(this.string, 'hidden', machine ? null : '');
    if (!machine) return;

    const facts = placeable.find(({ id }) => id === machine.kind)!;
    setText(this.#title, nameOf(machine.kind));
    setText(this.#where, bayName(machine));
    setText(this.#pace, fill(labels.units.sections, { n: Math.round(facts.pace * upgradeLevel(state, 'oil')) }));
    setText(this.#steam, String(facts.steam));
    let [missed, all] = [0, 0];
    for (const mark of journal.marksOf(machine.id)) {
      if (!mark) continue;
      missed += mark.busy;
      all += mark.busy + mark.struck + mark.noGrass;
    }
    setText(this.#missed, all > 0 ? percent(missed / all) : '0%');
    setClass(this.#missed, 'bad', missed > all * 0.1);
    show(this.#tools, state.unlocked.includes('peg-drums'));
    setText(this.#sell, fill(text.sell, { n: coins(machineRefund(state, machine.kind)) }));
    const price = machinePrice(state, machine.kind);
    setText(this.#another, fill(text.buyAnother, { n: coins(price) }));
    setClass(this.#anotherButton, 'far', price > state.money);
    this.#tie(machine.id);
  }

  /** Hangs on the side where the machine is not, and draws the string to it. */
  #tie(id: number): void {
    const at = this.#link.machineOnScreen(id);
    const known = at !== null && at.visible;
    setAttribute(this.string, 'hidden', known ? null : '');
    if (!known) return;
    const { left, right } = this.root.getBoundingClientRect();
    const wide = right - left;
    const onLeft = this.root.classList.contains('on-left');
    const rightEdge = innerWidth - wide * 1.12;
    if (!onLeft && at.x > rightEdge) this.root.classList.add('on-left');
    if (onLeft && at.x < wide * 1.3) this.root.classList.remove('on-left');
    const eyelet = this.root.querySelector('.eyelet')!.getBoundingClientRect();
    const [x, y] = [eyelet.left + eyelet.width / 2, eyelet.top + eyelet.height / 2];
    const sag = Math.max(20, Math.hypot(at.x - x, at.y - y) * 0.18);
    this.#line.setAttribute('d', `M${x} ${y}Q${(x + at.x) / 2} ${(y + at.y) / 2 + sag} ${at.x} ${at.y}`);
  }
}
