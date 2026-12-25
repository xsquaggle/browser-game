/**
 * The last minutes of a run, as far as they are paper: the five things that are said, and the card
 * at the end with the keepsakes. The scene itself belongs to rendering, and `stage` says how far it is.
 */
import type { Command, CommandResult, ReadonlyState } from '../sim/index.ts';
import { CELLS_PER_SECTION, cellCount, cellsTravelled, mainStrip } from '../sim/index.ts';
import { arrivalCard, endingLines, fill } from '../words/index.ts';
import type { EndingLine } from '../words/index.ts';
import { drawCountry, landNow, miles, yards } from './country.ts';
import { h, press, setAttribute, setClass } from './dom.ts';
import { drawIcon } from './icon.ts';
import { descriptionOf, nameOf } from './names.ts';

/** How far the last scene has got. */
export type EndingStage = 'silence' | 'shears' | 'leaving' | 'crossing' | 'next-shed';

export interface EndingLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  say(line: EndingLine, seconds: number): void;
}

/** When each line is said: seconds into a stage. The first silence of the game is left alone for a while. */
const CUES: readonly { stage: EndingStage | 'braking'; after: number; stays: number }[] = [
  { stage: 'braking', after: 3, stays: 4 },
  { stage: 'silence', after: 5, stays: 3.5 },
  { stage: 'leaving', after: 1.2, stays: 3.5 },
  { stage: 'crossing', after: 7, stays: 3.5 },
  { stage: 'next-shed', after: 1.5, stays: 3 },
  { stage: 'next-shed', after: 5.5, stays: 4 },
];
/** Seconds after the last word until the card comes. */
const CARD_AFTER = 11;

export class Ending {
  readonly #root: HTMLElement;
  readonly #link: EndingLink;
  #stage: EndingStage | 'braking' | null = null;
  #since = 0;
  #card: HTMLDialogElement | null = null;

  constructor(root: HTMLElement, link: EndingLink) {
    this.#root = root;
    this.#link = link;
  }

  /** `staged` is undefined where nobody plays the last scene. Then the card comes by itself. */
  update(state: ReadonlyState, seconds: number, staged: EndingStage | null | undefined): void {
    const stage = stageOf(state, staged);
    if (stage !== this.#stage) {
      this.#stage = stage;
      this.#since = 0;
      if (stage !== 'next-shed') this.#putAway();
    }
    if (stage === null) return;
    const before = this.#since;
    this.#since += seconds;
    for (const [i, cue] of CUES.entries()) {
      if (cue.stage === stage && before < cue.after && this.#since >= cue.after) this.#link.say(endingLines[i]!, cue.stays);
    }
    if (stage === 'next-shed' && this.#since >= CARD_AFTER && !this.#card) this.#lay(state);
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

    const card = h('dialog', 'letter arrival',
      h('div', 'letter-paper',
        h('h2', '', words.title),
        drawCountry(landNow(state), 3),
        h('div', 'distances',
          h('p', '', fill(words.byCountry, { n: miles(cellsTravelled(main)) })),
          h('p', '', fill(words.byTrain, { n: yards(cellCount(main) + CELLS_PER_SECTION) }))),
        h('p', 'thanks', words.thanks),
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
  #taken: string | null = null;

  #goOn(): void {
    if (this.#link.dispatch({ type: 'next-run', keepsake: this.#taken }).ok) this.#putAway();
    else this.#link.playCue('refuse');
  }

  #putAway(): void {
    this.#card?.remove();
    this.#card = null;
  }
}

function stageOf(state: ReadonlyState, staged: EndingStage | null | undefined): EndingStage | 'braking' | null {
  if (state.arrival === 'running' || state.arrival === 'stopping') return null;
  if (state.arrival === 'braking' || state.arrival === 'letting-go') return 'braking';
  if (staged !== undefined) return staged;
  return state.arrival === 'arrived' ? 'silence' : 'next-shed';
}
