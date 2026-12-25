/**
 * The back of a machine's label: the one fitting that it carries, the others that it could, and what each
 * would earn on this very land. Pointing at one shows the tickets that would come past the window with it.
 */
import { PEGS, fittingRefund, fittingsFor } from '../sim/index.ts';
import type { Command, CommandResult, DeepReadonly, Feel, Machine, ReadonlyState } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { h, press, replay, setAttribute, setClass, setText } from './dom.ts';
import { coins, signed } from './figures.ts';
import { Forecast } from './forecast.ts';
import type { Option } from './forecast.ts';
import { drawIcon, drawShapes } from './icon.ts';
import { feelPictures } from './icons/feels.ts';
import { descriptionOf, nameOf } from './names.ts';
import { refusalText } from './refusals.ts';
import { drawTicket } from './ticket.ts';

const text = labels.fittings;
/** Of a frame, for running the works ahead. */
const MILLISECONDS = 3;
/** Less than this share of all fares is no difference that anybody could plan with. */
const NOTICED = 0.005;

type ReadonlyMachine = DeepReadonly<Machine>;

export interface FittingLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  tell(text: string): void;
}

/** Whether there is anything yet that a machine of this kind could carry. */
export function canCarry(state: ReadonlyState, kind: string): boolean {
  return fittingsFor(state, kind).some(({ needs }) => needs === null);
}

interface Choice {
  id: string;
  root: HTMLElement;
  button: HTMLButtonElement;
  price: HTMLElement;
  gain: HTMLElement;
  feels: { feel: Feel; button: HTMLButtonElement; gain: HTMLElement }[];
  /** What is missing to pay for it. */
  short: number;
}

/** One id for a fitting, or for a fitting with a setting. */
const optionId = (id: string, feel?: Feel) => (feel ? `${id} ${feel}` : id);

export class FittingSide {
  readonly root: HTMLElement;
  readonly #link: FittingLink;
  readonly #forecast = new Forecast();
  readonly #picture = h('span', 'machine');
  readonly #place = h('span', 'place');
  readonly #name = h('b');
  readonly #about = h('span');
  readonly #list = h('div', 'choices');
  readonly #proofs = h('div', 'proofs');
  #choices: Choice[] = [];
  #kind = '';
  #machine: ReadonlyMachine | null = null;
  #carried: string | null = null;
  /** The option under the pointer, or with the focus. */
  #pointed: { id: string; feel?: Feel } | null = null;
  #drawn = '';

  constructor(link: FittingLink) {
    this.#link = link;
    for (let i = 0; i < PEGS; i++) this.#proofs.append(h('div', 'proof'));
    this.root = h('div', 'back',
      h('div', 'carries', h('span', 'pictures', this.#picture, this.#place), h('p', '', this.#name, this.#about)),
      h('div', 'heads', h('b', '', text.title), h('small', '', text.gain)),
      this.#list,
      h('div', 'heads', h('b', '', text.proof)),
      this.#proofs,
    );
    this.root.addEventListener('pointerleave', () => (this.#pointed = null));
  }

  update(state: ReadonlyState, machine: ReadonlyMachine): void {
    this.#machine = machine;
    const fittings = fittingsFor(state, machine.kind).filter(({ needs }) => needs === null);
    const kind = `${machine.kind} ${fittings.map(({ id }) => id).join(' ')}`;
    if (kind !== this.#kind) {
      this.#kind = kind;
      this.#pointed = null;
      this.#picture.replaceChildren(drawIcon(machine.kind));
      this.#choices = fittings.map(({ id, feels }) => this.#makeChoice(id, feels));
      this.#list.replaceChildren(...this.#choices.map(({ root }) => root));
    }

    const pointed = this.#pointed;
    const first = pointed && optionId(pointed.id, pointed.feel ?? (hasFeels(fittings, pointed.id) ? machine.feels : undefined));
    const bare: Command[] = machine.fitting === null ? [] : [{ type: 'fit', machineId: machine.id, id: null }];
    this.#forecast.update(state, machine, bare, optionsOf(machine, fittings), first, MILLISECONDS);

    const refund = fittingRefund(state, machine.fitting);
    for (const [i, choice] of this.#choices.entries()) {
      const { id, price, feels } = fittings[i]!;
      const isOn = machine.fitting === id;
      const cost = price - refund;
      setClass(choice.root, 'fitted', isOn);
      choice.short = cost - state.money;
      setClass(choice.root, 'far', !isOn && choice.short > 0);
      setText(choice.price, isOn ? fill(text.takeOff, { n: coins(refund) })
        : cost < 0 ? fill(text.swap, { n: `−${coins(-cost)}` })
        : fill(machine.fitting ? text.swap : text.fit, { n: coins(cost) }));
      this.#showGain(choice.gain, optionId(id, feels.length > 0 ? machine.feels : undefined));
      for (const { feel, button, gain } of choice.feels) {
        setAttribute(button, 'aria-checked', String(machine.feels === feel));
        this.#showGain(gain, optionId(id, feel));
      }
    }
    this.#showCarried(machine);
    this.#showProofs(first ?? (machine.fitting && optionId(machine.fitting, hasFeels(fittings, machine.fitting) ? machine.feels : undefined)) ?? '');
  }

  /** A part has just been bolted on, or taken off. */
  #showCarried({ kind, fitting, feels }: ReadonlyMachine): void {
    if (fitting !== this.#carried) {
      this.#carried = fitting;
      replay(this.#place, 'bolted');
    }
    const shown = this.#pointed?.id ?? fitting;
    if (setAttributeChanged(this.#place, 'data-id', shown ?? '')) this.#place.replaceChildren(...(shown ? [drawIcon(shown)] : []));
    setClass(this.#place, 'only-thought', shown !== null && shown !== fitting);
    setText(this.#name, shown ? nameOf(shown) : text.none);
    const feel = this.#pointed?.feel ?? (shown === fitting && this.#choices.find(({ id }) => id === shown)?.feels.length ? feels : undefined);
    setText(this.#about, feel ? `${text.feels}: ${asEnding(text.settings[feel])}.` : descriptionOf(shown ?? kind));
  }

  #showGain(badge: HTMLElement, id: string): void {
    const found = this.#forecast.of(id);
    const much = found !== null && Math.abs(found.gain) > NOTICED * Math.max(1, found.perMinute);
    setText(badge, found === null ? '' : much ? signed(found.gain) : '0');
    setClass(badge, 'more', much && found.gain > 0);
    setClass(badge, 'less', much && found.gain < 0);
  }

  #showProofs(id: string): void {
    const drawn = `${this.#machine!.id} ${id} ${this.#forecast.serial}`;
    if (drawn === this.#drawn) return;
    const found = this.#forecast.of(id);
    setClass(this.#proofs, 'unknown', found === null);
    if (!found) return;
    this.#drawn = drawn;
    for (const [i, proof] of [...this.#proofs.children].entries()) {
      const ticket = found.tickets[i];
      proof.replaceChildren(ticket ? drawTicket(ticket) : h('i', 'no-ticket'));
    }
  }

  #makeChoice(id: string, settings: readonly Feel[]): Choice {
    const price = h('small', 'n');
    const gain = h('span', 'change n');
    const button = press('part', () => this.#fit(id), h('span', 'picture', drawIcon(id)), h('span', 'text', h('b', '', nameOf(id)), price), gain);
    this.#point(button, { id });
    const feels = settings.map((feel) => {
      const gain = h('span', 'change n');
      const button = press('feel', () => this.#feel(id, feel), drawShapes(feelPictures[feel], 'icon'), gain);
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-label', text.settings[feel]);
      this.#point(button, { id, feel });
      return { feel, button, gain };
    });
    const group = feels.length > 0 && h('div', 'feels', ...feels.map(({ button }) => button));
    if (group) {
      group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-label', text.feels);
    }
    return { id, root: h('div', 'choice-of-part', button, group), button, price, gain, feels, short: 0 };
  }

  #point(button: HTMLElement, option: { id: string; feel?: Feel }): void {
    button.addEventListener('pointerenter', () => {
      this.#pointed = option;
      this.#link.playCue('hover');
    });
    button.addEventListener('focus', () => (this.#pointed = option));
    button.addEventListener('blur', () => (this.#pointed = null));
  }

  /** Fits it, or takes it off if it is on. */
  #fit(id: string): boolean {
    const machine = this.#machine!;
    const result = this.#link.dispatch({ type: 'fit', machineId: machine.id, id: machine.fitting === id ? null : id });
    if (result.ok) return true;
    const choice = this.#choices.find((each) => each.id === id)!;
    this.#link.playCue('refuse');
    this.#link.tell(refusalText(result.reason, { short: choice.short }));
    replay(choice.root, 'refused');
    return false;
  }

  /** A setting is free, but there has to be a feeler to set. */
  #feel(id: string, feel: Feel): void {
    const machine = this.#machine!;
    if (machine.fitting !== id && !this.#fit(id)) return;
    this.#link.dispatch({ type: 'set-feeler', machineId: machine.id, feels: feel });
  }
}

type Fittings = ReturnType<typeof fittingsFor>;

function hasFeels(fittings: Fittings, id: string): boolean {
  return fittings.find((fitting) => fitting.id === id)!.feels.length > 0;
}

/** Everything that the machine could carry, each with every setting it has. */
function optionsOf({ id: machineId }: ReadonlyMachine, fittings: Fittings): Option[] {
  return fittings.flatMap(({ id, feels }): Option[] => {
    const fit: Command = { type: 'fit', machineId, id };
    if (feels.length === 0) return [{ id: optionId(id), commands: [fit] }];
    return feels.map((feel) => ({ id: optionId(id, feel), commands: [fit, { type: 'set-feeler', machineId, feels: feel }] }));
  });
}

/** A setting as the end of a sentence that its heading has begun. */
function asEnding(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1);
}

function setAttributeChanged(element: Element, name: string, value: string): boolean {
  if (element.getAttribute(name) === value) return false;
  element.setAttribute(name, value);
  return true;
}
