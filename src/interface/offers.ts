import { nextUpgrade, rollShare, mainStrip, stationPartPrice, steam } from '../sim/index.ts';
import type { Command, CommandResult, ReadonlyState, SimEvent, Upgrade } from '../sim/index.ts';
import { tuning } from '../content/tuning.ts';
import { fill, labels } from '../words/index.ts';
import { h, press, replay, setClass, setText, show } from './dom.ts';
import { price as priceOf } from './figures.ts';
import { drawIcon } from './icon.ts';
import type { Journal } from './journal.ts';
import { nameOf } from './names.ts';
import { refusalText } from './refusals.ts';

export interface OffersLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  tell(text: string): void;
}

type OfferId = Exclude<Upgrade, 'gearing'> | 'splice' | 'station';
interface Offer {
  text: string;
  price: number;
}
interface Ticket {
  root: HTMLButtonElement;
  text: HTMLElement;
  price: HTMLElement;
  short: number;
}

/** The part of its price at which another carriage comes in sight. */
const IN_SIGHT = 0.4;
/** Seconds for which a machine has to miss cells before anything is offered that makes it quicker. */
const MISSING_FOR = 10;
/** From this share of cells missed, a machine counts as too slow. */
const TOO_SLOW = 0.1;

const COMMANDS: Readonly<Record<OfferId, Command>> = {
  splice: { type: 'splice' },
  station: { type: 'build-station-part' },
  carriage: { type: 'upgrade', id: 'carriage' },
  boiler: { type: 'upgrade', id: 'boiler' },
  shafts: { type: 'upgrade', id: 'shafts' },
  oil: { type: 'upgrade', id: 'oil' },
  paste: { type: 'upgrade', id: 'paste' },
};
const IDS = Object.keys(COMMANDS) as OfferId[];

/** Not enough is left for another machine. */
function isOutOfSteam(state: ReadonlyState): boolean {
  const { used, available } = steam(state);
  return available - used < 1;
}

/** Improvements under the board. Each is offered when the works show that they could use it. */
export class Offers {
  readonly root = h('div', 'offers');
  readonly #link: OffersLink;
  readonly #tickets = new Map<OfferId, Ticket>();
  /** What has been offered stays on offer, until there is nothing left of it. */
  #found = new Set<OfferId>();
  #missing = 0;
  #tick = 0;

  constructor(link: OffersLink) {
    this.#link = link;
    for (const id of IDS) {
      const text = h('small');
      const price = h('span', 'price n');
      const root = press('ticket small offer', () => this.#buy(id),
        h('span', 'picture', drawIcon(id)), h('span', 'text', h('b', 'name', nameOf(id)), price, text));
      root.addEventListener('pointerenter', () => link.playCue('hover'));
      this.#tickets.set(id, { root, text, price, short: 0 });
      this.root.append(root);
    }
  }

  /** Returns whether one of them is the one thing to do now. */
  update(state: ReadonlyState, events: readonly SimEvent[], journal: Journal, seconds: number): boolean {
    if (state.tick < this.#tick) {
      this.#found.clear();
      this.#missing = 0;
    }
    this.#tick = state.tick;
    this.#look(state, events, journal, seconds);
    for (const id of IDS) {
      const ticket = this.#tickets.get(id)!;
      const offer = this.#offer(state, id);
      show(ticket.root, offer !== null);
      if (!offer) continue;
      ticket.short = offer.price - state.money;
      setText(ticket.text, offer.text);
      setText(ticket.price, priceOf(offer.price));
      setClass(ticket.root, 'far', ticket.short > 0);
      setClass(ticket.root, 'go', id === 'splice' || (id === 'boiler' && ticket.short <= 0 && isOutOfSteam(state)));
    }
    show(this.root, IDS.some((id) => !this.#tickets.get(id)!.root.hidden));
    return IDS.some((id) => !this.#tickets.get(id)!.root.hidden && this.#tickets.get(id)!.root.classList.contains('go'));
  }

  /** Watches for the first sign that something would help. */
  #look(state: ReadonlyState, events: readonly SimEvent[], journal: Journal, seconds: number): void {
    if (state.locomotive && isOutOfSteam(state)) this.#found.add('boiler');

    const carriage = nextUpgrade(state, 'carriage');
    if (carriage && state.money >= carriage.price * IN_SIGHT) this.#found.add('carriage');

    const slow = state.machines.some(({ id }) => {
      const marks = journal.marksOf(id).filter((mark) => mark !== null);
      const missed = marks.reduce((sum, { busy }) => sum + busy, 0);
      return missed > TOO_SLOW * marks.reduce((sum, { struck, busy, noGrass }) => sum + struck + busy + noGrass, 0);
    });
    this.#missing = slow ? this.#missing + seconds : 0;
    for (const id of ['shafts', 'oil'] as const) if (this.#missing >= MISSING_FOR || state.levels[id] > 0) this.#found.add(id);

    if (state.levels.paste > 0 || events.some((event) => event.type === 'thing-fell' && event.cause === 'unset')) this.#found.add('paste');
  }

  #offer(state: ReadonlyState, id: OfferId): Offer | null {
    const { shop } = labels;
    if (id === 'splice') {
      const near = !mainStrip(state).joined && rollShare(state) <= tuning.belt.rollWarningShares[0]!;
      return near ? { text: '', price: 0 } : null;
    }
    if (id === 'station') {
      const price = stationPartPrice(state);
      return price === null ? null : { text: fill(shop.station, { name: labels.stationParts[state.stationParts] ?? '' }), price };
    }
    const next = nextUpgrade(state, id);
    if (!next || next.needs || !this.#found.has(id)) return null;
    const numbers = {
      carriage: next.level,
      boiler: next.level,
      shafts: next.level,
      oil: Math.round((next.level - 1) * 100),
      paste: Math.round((1 - next.level) * 100),
    };
    return { text: fill(shop[id], { n: numbers[id] }), price: next.price };
  }

  #buy(id: OfferId): void {
    const { root, short } = this.#tickets.get(id)!;
    const result = this.#link.dispatch(COMMANDS[id]);
    if (result.ok) return;
    this.#link.playCue('refuse');
    this.#link.tell(refusalText(result.reason, { short }));
    replay(root, 'refused');
  }
}
