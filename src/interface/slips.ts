import type { Remark } from '../words/index.ts';
import { h, replay, show } from './dom.ts';
import { drawShapes } from './icon.ts';
import { passengerIcon } from './icons/hats.ts';

/** Seconds that a line of help stays, and for every letter in it. */
const STAY = { least: 1.6, letter: 0.055 };

/** What a passenger says, on a paper slip with the speaker's hat beside it. */
export class Speech {
  readonly root = h('div', 'says');
  readonly #who = h('span', 'who');
  readonly #text = h('span', 'words');
  #left = 0;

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
    replay(this.root, 'spoken');
  }

  hush(): void {
    this.#left = 0;
  }

  /** `at` is the spot on the page that the slip points at. Without one it keeps to its usual place. */
  update(seconds: number, at: { x: number; y: number; visible: boolean } | null): void {
    if (this.root.hidden) return;
    this.#left -= seconds;
    show(this.root, this.#left > 0);
    if (!at?.visible) {
      this.root.style.removeProperty('translate');
      this.root.classList.remove('pointing');
      return;
    }
    const { width, height } = this.root.getBoundingClientRect();
    const margin = 16;
    const x = Math.max(margin, Math.min(innerWidth - width - margin, at.x - width * 0.3));
    const y = Math.max(margin, at.y - height - margin);
    this.root.classList.add('pointing');
    this.root.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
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
