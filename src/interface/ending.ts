/**
 * The last minutes of a run, as far as they are paper: the few things that are said, and the card
 * at the end with the keepsakes. The scene itself is played in the picture, which says what is on.
 */
import type { Command, CommandResult, ReadonlyState } from '../sim/index.ts';
import { CELLS_PER_SECTION, cellCount, cellsTravelled, mainStrip } from '../sim/index.ts';
import { arrivalCard, endingLines, fill } from '../words/index.ts';
import type { EndingLine } from '../words/index.ts';
import { drawCountry, landNow, miles, yards } from './country.ts';
import { h, press, setAttribute, setClass } from './dom.ts';
import { drawIcon } from './icon.ts';
import { descriptionOf, nameOf } from './names.ts';

/** What the last scene asks of the paper right now. */
export interface EndingStage {
  /** Which of `endingLines` is being said. */
  readonly line: number | null;
  /** The arrival card lies on the picture. */
  readonly card: boolean;
}

export interface EndingLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  /** Says a line until the next one, or until null. */
  say(line: EndingLine | null): void;
}

/** Sections of the country in one row of the card, which makes each about as large as a ticket. */
const IN_A_ROW = 12;

export class Ending {
  readonly #root: HTMLElement;
  readonly #link: EndingLink;
  #line: number | null = null;
  #card: HTMLDialogElement | null = null;
  #taken: string | null = null;

  constructor(root: HTMLElement, link: EndingLink) {
    this.#root = root;
    this.#link = link;
  }

  /** `stage` is undefined where nobody plays the last scene. Then the card comes with the cut. */
  update(state: ReadonlyState, stage: EndingStage | null | undefined): void {
    const line = stage?.line ?? null;
    if (line !== this.#line) {
      this.#line = line;
      this.#link.say(line === null ? null : (endingLines[line] ?? null));
    }
    const due = stage === undefined ? state.arrival === 'cut' : stage?.card === true;
    if (due && !this.#card) this.#lay(state);
    else if (!due) this.#putAway();
  }

  /** The card: how far everything went, and one thing to take along. */
  #lay(state: ReadonlyState): void {
    const main = mainStrip(state);
    const words = arrivalCard;
    const goOn = press('ticket plain go go-on', () => this.#goOn(), words.goOn);
    const keepsakes = state.offered.map((id) => {
      const button = press('keepsake', () => {
        for (const other of keepsakes) setAttribute(other, 'aria-pressed', String(other === button));
        this.#taken = id;
        setClass(goOn, 'waiting', false);
        this.#link.playCue('stamp');
      }, drawIcon(id), h('b', '', nameOf(id)), h('span', '', descriptionOf(id)));
      button.setAttribute('aria-pressed', 'false');
      return button;
    });
    this.#taken = null;
    setClass(goOn, 'waiting', keepsakes.length > 0);

    const land = landNow(state);
    const card = h('dialog', 'letter arrival',
      h('div', 'letter-paper',
        h('h2', '', words.title),
        drawCountry(land, Math.max(1, Math.round(land.length / IN_A_ROW))),
        h('div', 'distances',
          h('p', '', fill(words.byCountry, { n: miles(cellsTravelled(main)) })),
          h('p', '', fill(words.byTrain, { n: yards(cellCount(main) + CELLS_PER_SECTION) })),
          h('p', 'thanks', words.thanks)),
        keepsakes.length > 0 && h('h3', '', words.keepsake),
        keepsakes.length > 0 && h('div', 'keepsakes', ...keepsakes),
        goOn,
      ));
    // Nothing is lost by waiting, but there is no way past it either.
    card.addEventListener('cancel', (event) => event.preventDefault());
    this.#card = card;
    this.#root.append(card);
    card.showModal();
    (keepsakes[0] ?? goOn).focus({ preventScroll: true });
    this.#link.playCue('arrival');
  }

  #goOn(): void {
    if (!this.#link.dispatch({ type: 'next-run', keepsake: this.#taken }).ok) this.#link.playCue('refuse');
  }

  #putAway(): void {
    this.#card?.remove();
    this.#card = null;
  }
}
