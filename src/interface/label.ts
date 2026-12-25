import { machinePrice, machineRefund, upgradeLevel } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { h, press, replay, setAttribute, setClass, setText, show } from './dom.ts';
import { coins, percent } from './figures.ts';
import { FittingSide, canCarry } from './fitting.ts';
import type { FittingLink } from './fitting.ts';
import { drawIcon } from './icon.ts';
import type { Journal } from './journal.ts';
import { placeable } from './machines.ts';
import { fill, labels } from '../words/index.ts';
import { bayName, nameOf } from './names.ts';

const text = labels.machineLabel;

export interface LabelLink extends FittingLink {
  /** Where a machine is on the page, or null if that is not known. */
  machineOnScreen(id: number): { x: number; y: number; visible: boolean } | null;
  move(machineId: number): void;
  sell(machineId: number): void;
  another(kind: string): void;
  shift(machineId: number, by: 1 | -1): void;
  setAll(machineId: number, on: boolean): void;
  /** Where the left side of the page is free for paper of this height that hangs from the top, in pixels. */
  freeOnLeft(bottom: number): number;
}

/**
 * The luggage label of the machine that was clicked, tied to it with a string. In front are the
 * facts. Once there are fittings it can be turned over, and it stays on that side for the next machine.
 */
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
  readonly #back: FittingSide;
  readonly #turn: HTMLButtonElement;
  readonly #carried = h('span', 'picture');
  readonly #carriedName = h('span');
  #isTurned = false;
  #canTurn = false;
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
    this.#back = new FittingSide(link);
    this.#turn = press('ticket plain turn', () => this.turn(), this.#carried, this.#carriedName, h('kbd', '', 'F'));
    this.root = h('section', 'label',
      h('div', 'label-paper', this.#title, this.#where, h('div', 'front', facts, this.#tools, buttons), this.#back.root, this.#turn), h('i', 'eyelet'));
    this.root.hidden = true;

    this.string = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.string.setAttribute('class', 'string');
    this.#line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    this.string.append(this.#line);
  }

  /** To the other side, or to the one that is asked for. */
  turn(over = !this.#isTurned): void {
    if (over === this.#isTurned) return;
    this.#isTurned = over;
    this.#link.playCue('press');
    replay(this.root, 'turned');
  }

  /** F turns it over. Returns whether there was anything to turn. */
  useKey(): boolean {
    if (this.root.hidden || !this.#canTurn) return false;
    this.turn();
    return true;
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
    setText(this.#sell, fill(text.sell, { n: coins(machineRefund(state, machine)) }));
    const price = machinePrice(state, machine.kind);
    setText(this.#another, fill(text.buyAnother, { n: coins(price) }));
    setClass(this.#anotherButton, 'far', price > state.money);

    this.#canTurn = canCarry(state, machine.kind);
    const isBack = this.#isTurned && this.#canTurn;
    setClass(this.root, 'over', isBack);
    show(this.#turn, this.#canTurn);
    if (isBack) this.#back.update(state, machine);
    const carried = isBack ? '' : (machine.fitting ?? 'nothing');
    if (this.#carried.dataset['id'] !== carried) {
      this.#carried.dataset['id'] = carried;
      this.#carried.replaceChildren(...(carried && machine.fitting ? [drawIcon(machine.fitting)] : []));
      setText(this.#carriedName, isBack ? labels.fittings.turnOver : machine.fitting ? nameOf(machine.fitting) : labels.fittings.none);
    }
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
    if (onLeft) this.root.style.setProperty('--left', `${this.#link.freeOnLeft(this.root.getBoundingClientRect().bottom)}px`);
    const eyelet = this.root.querySelector('.eyelet')!.getBoundingClientRect();
    const [x, y] = [eyelet.left + eyelet.width / 2, eyelet.top + eyelet.height / 2];
    const sag = Math.max(20, Math.hypot(at.x - x, at.y - y) * 0.18);
    this.#line.setAttribute('d', `M${x} ${y}Q${(x + at.x) / 2} ${(y + at.y) / 2 + sag} ${at.x} ${at.y}`);
  }
}
