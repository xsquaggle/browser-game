import { nightBays } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { h, press, setText, show } from './dom.ts';
import { fine } from './figures.ts';
import type { Journal } from './journal.ts';
import { nameOf } from './names.ts';
import { drawReturn, verdictOf } from './return-ticket.ts';
import type { Spot } from './slip-place.ts';
import { Tag } from './tag.ts';

const text = labels.night;

/** The night carriage can be chosen, picked up and found on the page like a machine, under a name in place of a number. */
export interface NightView {
  readonly builder: {
    readonly status: { readonly selected: number | 'night' | null };
    select(what: number | 'night' | null): void;
    pickUp(state: ReadonlyState, what: number | 'night'): void;
  };
  machineOnScreen(what: number | 'night'): Spot | null;
}

export interface NightLink {
  /** Where the night carriage is on the page, or null if that is not known. */
  onScreen(): Spot | null;
  move(): void;
  freeOnLeft(bottom: number): number;
}

/**
 * The luggage label of the night carriage. It pays for the view and not for the place where it hangs, so
 * the largest thing here is the last piece of land, by day and by night.
 */
export class NightLabel {
  readonly tag: Tag;
  readonly #link: NightLink;
  readonly #where = h('small', 'where');
  readonly #ticket = h('div', 'halves');
  readonly #verdict = h('p', 'verdict');
  readonly #earns = h('dd', 'n');
  readonly #alike = h('dd', 'n');
  #printed: number | null | undefined;

  constructor(link: NightLink) {
    this.#link = link;
    const paper = h('div', 'label-paper',
      h('h2', '', nameOf('night-carriage')), this.#where, this.#ticket, this.#verdict,
      h('dl', '', h('dt', '', labels.board.perMinute), this.#earns, h('dt', '', text.unchanged), this.#alike),
      h('div', 'buttons', press('ticket plain', () => link.move(), h('span', '', labels.machineLabel.move, ' ', h('small', '', text.roll)), h('kbd', '', 'M'))),
    );
    this.tag = new Tag(paper, (bottom) => link.freeOnLeft(bottom));
  }

  /** `pointed` is the column of the ticket to show, if not the last one. */
  update(state: ReadonlyState, journal: Journal, isChosen: boolean, pointed: number | null): void {
    const { night } = state;
    show(this.tag.root, isChosen && night !== null);
    if (!isChosen || night === null) {
      this.tag.untie();
      return;
    }
    const bays = nightBays(night);
    setText(this.#where, fill(text.where, { from: bays[0]! + 1, to: bays.at(-1)! + 1, run: labels.runs.near.return }));
    setText(this.#earns, fill(labels.units.money, { n: fine(journal.nightRate(state)) }));
    setText(this.#alike, fill(text.ofEight, { n: journal.nights.filter((ticket) => ticket?.seen).length }));
    const ticket = journal.nights[pointed ?? journal.latestNight] ?? null;
    if (this.#printed !== (ticket?.serial ?? null)) {
      this.#printed = ticket?.serial ?? null;
      this.#ticket.replaceChildren(...(ticket ? [drawReturn(ticket)] : []));
      setText(this.#verdict, ticket ? verdictOf(ticket) : text.verdicts.nothingYet);
    }
    this.tag.tie(this.#link.onScreen());
  }
}
