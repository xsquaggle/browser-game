import type { Remark } from '../words/index.ts';
import { h, replay, show } from './dom.ts';
import { drawShapes } from './icon.ts';
import { passengerIcon } from './icons/hats.ts';
import { placeSlip } from './slip-place.ts';
import type { Rect, Size, Spot } from './slip-place.ts';

/** Seconds that a line of help stays, and for every letter in it. */
const STAY = { least: 1.6, letter: 0.055 };

/** What a passenger says, on a paper slip with the speaker's hat beside it. */
export class Speech {
  readonly root = h('div', 'says');
  readonly #who = h('span', 'who');
  readonly #text = h('span', 'words');
  #left = 0;
  /** Its size, and the papers around it, measured when it was laid down. */
  #around: { slip: Size; papers: readonly Rect[] } | null = null;

  constructor() {
    this.root.append(this.#who, this.#text);
    this.root.setAttribute('role', 'status');
    this.root.hidden = true;
  }

  say({ words, voice, mood, seconds }: Omit<Remark, 'condition'>): void {
    this.#text.textContent = words;
    this.#who.replaceChildren(drawShapes(passengerIcon(voice), 'icon'));
    this.root.dataset['mood'] = mood;
    this.#left = seconds;
    this.root.hidden = false;
    this.#around = null;
    replay(this.root, 'spoken');
  }

  hush(): void {
    this.#left = 0;
  }

  /**
   * `at` is where the speaker is on the page. Without one the slip keeps to its usual place. `papers` says
   * what else lies on the picture, and is only asked when somebody begins to speak.
   */
  update(seconds: number, at: Spot | null, papers: () => readonly Rect[]): void {
    if (this.root.hidden) return;
    this.#left -= seconds;
    show(this.root, this.#left > 0);
    if (!at) {
      this.root.style.removeProperty('translate');
      delete this.root.dataset['tail'];
      return;
    }
    this.#around ??= { slip: this.root.getBoundingClientRect(), papers: papers() };
    const { left, top, tail, along } = placeSlip(this.#around.slip, at, { width: innerWidth, height: innerHeight }, this.#around.papers);
    this.root.dataset['tail'] = tail;
    this.root.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
    this.root.style.setProperty('--along', `${Math.round(along)}px`);
  }
}

/** A line of plain help: why something was refused, or what is in hand. */
export class Hint {
  readonly root = h('div', 'hint sheet');
  #left = 0;

  constructor() {
    this.root.setAttribute('role', 'status');
    this.root.hidden = true;
  }

  tell(text: string): void {
    this.root.textContent = text;
    this.#left = STAY.least + text.length * STAY.letter;
    this.root.hidden = false;
    replay(this.root, 'spoken');
  }

  /** `standing` is shown for as long as it holds, unless something else was just said. */
  update(seconds: number, standing: string | null): void {
    this.#left -= seconds;
    if (this.#left > 0) return;
    if (standing !== null && this.root.textContent !== standing) this.root.textContent = standing;
    show(this.root, standing !== null);
  }
}
