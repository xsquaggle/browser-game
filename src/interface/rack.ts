import { machinePrice, nextUnlock, steam } from '../sim/index.ts';
import type { Command, CommandResult, ReadonlyState } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { h, press, replay, setAttribute, setClass, setText, show } from './dom.ts';
import { price as priceOf } from './figures.ts';
import { drawIcon } from './icon.ts';
import { placeable } from './machines.ts';
import { nameOf } from './names.ts';
import { refusalText } from './refusals.ts';

export interface RackLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  /** Takes a kind of machine in hand, or puts it away. */
  choose(kind: string): void;
  /** Whether there is a bay for another machine of a kind. */
  hasRoom(kind: string): boolean;
  /** Says a sentence to the player. */
  tell(text: string): void;
}

interface Ticket {
  root: HTMLButtonElement;
  name: HTMLElement;
  price: HTMLElement;
}

/** What has to happen before something is delivered. */
function waitFor({ needs, laps }: NonNullable<ReturnType<typeof nextUnlock>>): string {
  if (needs === 'splice') return labels.shop.afterSplice;
  return needs ? fill(labels.shop.after, { name: nameOf(needs) }) : fill(labels.shop.lapsToGo, { n: laps });
}

/** The machines that can be placed, as tickets, and under a dust sheet the next thing to come. */
export class Rack {
  readonly root = h('section', 'rack');
  readonly #link: RackLink;
  readonly #tickets = new Map<string, Ticket>();
  readonly #sheet: Ticket;
  #next: string | null = null;
  /** What has just been bought from under the sheet. */
  #delivered: string | null = null;
  #nextPrice = 0;
  #money = 0;
  /** What each kind costs now. */
  readonly #prices = new Map<string, number>();

  constructor(link: RackLink) {
    this.#link = link;
    for (const [i, { id }] of placeable.entries()) {
      const ticket = this.#makeTicket(id, String(i + 1), () => this.#take(id));
      this.#tickets.set(id, ticket);
      this.root.append(ticket.root);
    }
    this.#sheet = this.#makeTicket(null, '', () => this.#unveil());
    this.#sheet.root.classList.add('covered');
    this.root.append(this.#sheet.root);
    this.root.hidden = true;
  }

  /** `inHand` is the kind being placed. `calm` keeps it from asking for anything, while something else does. */
  update(state: ReadonlyState, inHand: string | null, calm: boolean): void {
    // In the first minute the crane brings the machines. After that, the player chooses.
    show(this.root, state.locomotive);
    if (!state.locomotive) return;

    this.#money = state.money;
    const { used, available } = steam(state);
    const next = nextUnlock(state);
    // The Company cannot deliver everything before the splice, whatever the player can pay.
    const unveil = next !== null && next.delivered && next.price <= state.money;
    const delivered = this.#delivered;
    this.#delivered = null;
    for (const { id, steam: needs, isSold } of placeable) {
      const { root, price } = this.#tickets.get(id)!;
      const unlocked = state.unlocked.includes(id);
      show(root, unlocked);
      if (!unlocked) continue;
      const cost = machinePrice(state, id);
      this.#prices.set(id, cost);
      const steamless = used + needs > available + 1e-6;
      setText(price, cost === 0 && isSold ? labels.shop.paid : priceOf(cost));
      setClass(root, 'far', cost > state.money || steamless);
      setClass(root, 'steamless', steamless);
      // Whoever buys a machine wants to put it down, and it hangs on the crane as if they could.
      if (id === delivered && !inHand && cost <= state.money && !steamless && this.#link.hasRoom(id)) this.#link.choose(id);
      setClass(root, 'chosen', id === inHand);
      setAttribute(root, 'aria-pressed', String(id === inHand));
      // One red ticket at a time. A machine that has never been used comes before the next sheet.
      const untried = !state.machines.some((machine) => machine.kind === id);
      setClass(root, 'go', untried && !calm && !unveil && !inHand && cost <= state.money && !steamless);
    }

    show(this.#sheet.root, next !== null);
    setAttribute(this.root, 'data-count', String([...this.root.children].filter((child) => !(child as HTMLElement).hidden).length));
    if (!next) return;
    this.#nextPrice = next.price;
    if (next.id !== this.#next) {
      this.#next = next.id;
      this.#sheet.root.querySelector('.picture')!.replaceChildren(drawIcon(next.id), h('i', 'dust-sheet'));
      setText(this.#sheet.name, nameOf(next.id));
    }
    setText(this.#sheet.price, next.delivered ? priceOf(next.price) : waitFor(next));
    setClass(this.#sheet.root, 'waits', !next.delivered);
    setClass(this.#sheet.root, 'far', !unveil);
    setClass(this.#sheet.root, 'go', unveil && !calm);
  }

  #makeTicket(id: string | null, key: string, act: () => void): Ticket {
    const name = h('b', 'name', id && nameOf(id));
    const price = h('span', 'price n');
    const picture = h('span', 'picture', id && drawIcon(id));
    const root = press('ticket', act, picture, h('span', 'text', name, h('span', 'cost', price, h('span', 'want', drawIcon('boiler')))), key && h('kbd', '', key));
    root.addEventListener('pointerenter', () => this.#link.playCue('hover'));
    return { root, name, price };
  }

  #take(id: string): void {
    const { root } = this.#tickets.get(id)!;
    if (root.classList.contains('far') && !root.classList.contains('chosen')) {
      this.#refuse(root, refusalText(root.classList.contains('steamless') ? 'steam' : 'money', { short: this.short(id) }));
      return;
    }
    this.#link.playCue('press');
    this.#link.choose(id);
  }

  /** What is missing for another machine of a kind. */
  short(id: string | null): number {
    return (this.#prices.get(id ?? '') ?? 0) - this.#money;
  }

  #unveil(): void {
    if (!this.#next) return;
    const result = this.#link.dispatch({ type: 'unlock', id: this.#next });
    if (result.ok) this.#delivered = this.#next;
    else this.#refuse(this.#sheet.root, refusalText(result.reason, { short: this.#nextPrice - this.#money, kind: this.#next }));
  }

  #refuse(ticket: HTMLElement, why: string): void {
    this.#link.playCue('refuse');
    this.#link.tell(why);
    replay(ticket, 'refused');
  }
}
