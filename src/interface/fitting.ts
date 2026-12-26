/**
 * The back of a machine's label: the one fitting that it carries, the others that it could, and what each
 * would add to the fares on this very land. Every figure says what a press would do, compared with the works as
 * they are, and pointing at a part shows the tickets that would come past the window with it.
 */
import { PEGS, fittingRefund, fittingsFor } from '../sim/index.ts';
import type { Command, CommandResult, DeepReadonly, Feel, Machine, ReadonlyState } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { h, press, replay, setAttribute, setClass, setText } from './dom.ts';
import { coins, signed } from './figures.ts';
import { Forecast, MILLISECONDS, isWorthSaying } from './forecast.ts';
import type { Option } from './forecast.ts';
import { drawIcon, drawShapes } from './icon.ts';
import { feelPictures } from './icons/feels.ts';
import type { Ticket } from './journal.ts';
import { descriptionOf, nameOf } from './names.ts';
import { refusalText } from './refusals.ts';
import { drawTicket } from './ticket.ts';

const text = labels.fittings;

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

/** The option of carrying nothing any more. */
const TAKEN_OFF = 'off';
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
    for (let i = 0; i < PEGS; i++) this.#proofs.append(h('div', 'proof', h('i', 'no-ticket')));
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
    const optionFor = (id: string, feel?: Feel) => this.#optionFor(machine, id, feel);
    const first = pointed ? optionFor(pointed.id, pointed.feel) : null;
    this.#forecast.update(state, String(machine.id), [machine], optionsOf(machine, fittings), first, MILLISECONDS);

    const refund = fittingRefund(state, machine.fitting);
    for (const [i, choice] of this.#choices.entries()) {
      const { id, price } = fittings[i]!;
      const isOn = machine.fitting === id;
      const cost = price - refund;
      choice.short = cost - state.money;
      setClass(choice.root, 'fitted', isOn);
      setClass(choice.root, 'far', !isOn && choice.short > 0);
      setText(choice.price, isOn ? fill(text.takeOff, { n: coins(refund) })
        : cost < 0 ? fill(text.swap, { n: `−${coins(-cost)}` })
        : fill(machine.fitting ? text.swap : text.fit, { n: coins(cost) }));
      this.#showGain(choice.gain, optionFor(id));
      for (const { feel, button, gain } of choice.feels) {
        const isSet = isOn && machine.feels === feel;
        setAttribute(button, 'aria-checked', String(isSet));
        this.#showGain(gain, isSet ? null : optionFor(id, feel));
      }
    }
    this.#showCarried(machine);
    this.#showProofs(machine, first ?? '');
  }

  /** What a press would do: fit a part, with a setting if it has any, or take off the one that is on. */
  #optionFor(machine: ReadonlyMachine, id: string, feel?: Feel): string {
    if (feel) return machine.fitting === id && machine.feels === feel ? '' : optionId(id, feel);
    if (machine.fitting === id) return TAKEN_OFF;
    return optionId(id, this.#choices.find((choice) => choice.id === id)!.feels.length > 0 ? machine.feels : undefined);
  }

  /** A part has just been bolted on, or taken off. */
  #showCarried({ fitting, feels }: ReadonlyMachine): void {
    if (fitting !== this.#carried) {
      this.#carried = fitting;
      replay(this.#place, 'bolted');
    }
    const shown = this.#pointed?.id ?? fitting;
    if (this.#place.dataset['id'] !== (shown ?? '')) {
      this.#place.dataset['id'] = shown ?? '';
      this.#place.replaceChildren(...(shown ? [drawIcon(shown)] : []));
    }
    setClass(this.#place, 'only-thought', shown !== fitting);
    setText(this.#name, shown ? nameOf(shown) : text.none);
    const isSet = shown === fitting && this.#choices.some(({ id, feels }) => id === shown && feels.length > 0);
    const feel = this.#pointed?.feel ?? (isSet ? feels : undefined);
    setText(this.#about, feel ? `${text.feels} ${asEnding(text.settings[feel])}.` : shown ? descriptionOf(shown) : '');
  }

  /** Null if there is nothing that a press would change. */
  #showGain(badge: HTMLElement, id: string | null): void {
    const found = id === null ? null : this.#forecast.of(id);
    const much = found !== null && isWorthSaying(found);
    setText(badge, found === null ? '' : much ? signed(found.gain) : '0');
    setClass(badge, 'more', much && found.gain > 0);
    setClass(badge, 'less', much && found.gain < 0);
  }

  #showProofs({ id: machine }: ReadonlyMachine, id: string): void {
    const drawn = `${machine} ${id} ${this.#forecast.serial}`;
    if (drawn === this.#drawn) return;
    const found = this.#forecast.of(id);
    setClass(this.#proofs, 'unknown', found === null);
    if (!found) return;
    this.#drawn = drawn;
    const { tickets, nights } = found;
    setClass(this.#proofs, 'return', nights.some((ticket) => ticket !== null));
    for (const [i, proof] of [...this.#proofs.children].entries()) {
      const [day, night] = [tickets[i], nights[i]];
      // One figure for both halves, because one machine changes both.
      const change = (day?.change ?? 0) + (night?.change ?? 0);
      const isWorth = Math.abs(change) > 0.1 * Math.max(0.5, (day?.paid ?? 0) + (night?.paid ?? 0));
      proof.replaceChildren(
        h('span', `figure n ${change > 0 ? 'more' : 'less'}`, isWorth && signed(change, true)),
        ...[day, night].flatMap((ticket) => (ticket ? [drawTicket(plain(ticket))] : [])),
      );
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

/** Only what is to be seen. What it pays is said by the figure over it. */
const plain = (ticket: Ticket): Ticket => ({ ...ticket, seen: false, repeated: false, change: null });

type Fittings = ReturnType<typeof fittingsFor>;

/** Everything that can be done about it: each part with every setting it has, or none. */
function optionsOf({ id: machineId, fitting }: ReadonlyMachine, fittings: Fittings): Option[] {
  const off: Option[] = fitting === null ? [] : [{ id: TAKEN_OFF, commands: [{ type: 'fit', machineId, id: null }] }];
  return [...off, ...fittings.flatMap(({ id, feels }): Option[] => {
    const fit: Command = { type: 'fit', machineId, id };
    if (feels.length === 0) return [{ id: optionId(id), commands: [fit] }];
    return feels.map((feel) => ({ id: optionId(id, feel), commands: [fit, { type: 'set-feeler', machineId, feels: feel }] }));
  })];
}

/** A setting as the end of a sentence that its heading has begun. */
function asEnding(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1);
}
