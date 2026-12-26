/**
 * A long ticket from the conductor: what to do, and why. Along its lower edge is a place for every lesson of the first
 * shift. When one is done, the arm that collects the fares comes down from the top of the page and punches it.
 */
import { fill, laterLessons, lessonCard, lessons, prospects } from '../../words/index.ts';
import type { LessonId } from '../../words/index.ts';
import { h, press, replay, setAttribute, setClass, setText, show } from '../dom.ts';
import { drawShapes } from '../icon.ts';
import { ARM, clover } from './drawings.ts';

const SVG = 'http://www.w3.org/2000/svg';
const texts = { ...lessons, ...laterLessons };

/** Seconds from the moment that the arm comes in: the punch closes, and the arm has gone again. Then there is the next note. */
const PUNCH = { bites: 0.3, gone: 0.62 };
/** The stub with the places, in units of its own drawing. */
const STUB = { wide: 300, high: 26 };

interface Shown {
  readonly id: LessonId;
  readonly values?: Readonly<Record<string, string | number>>;
}

export class ConductorCard {
  readonly root: HTMLElement;
  readonly #todo = h('b', 'todo');
  readonly #why = h('p', 'why');
  readonly #away: HTMLButtonElement;
  readonly #arm: HTMLElement;
  readonly #stub: SVGSVGElement;
  readonly #paper: SVGPathElement;
  readonly #open: SVGPathElement;
  readonly #places: number;
  readonly #playCue: (name: string) => void;
  /** How many places have been punched, on the paper. */
  #punched = 0;
  /** Seconds since the arm came in, or null. */
  #punching: number | null = null;
  #next: { card: Shown; count: number } | null = null;

  /** `away` is what the button in its corner does. */
  constructor(places: number, playCue: (name: string) => void, away: () => void) {
    this.#places = places;
    this.#playCue = playCue;
    this.#away = press('lesson-away', away, h('span', '', lessonCard.skip), h('i'));
    [this.#stub, this.#paper, this.#open] = drawStub();
    this.#arm = h('div', 'arm', drawShapes(ARM.open, 'open', ARM.box), drawShapes(ARM.closed, 'closed', ARM.box));
    this.root = h('section', 'lesson',
      h('div', 'lesson-sheet', h('div', 'lesson-paper', h('small', 'from', lessonCard.from), this.#away, this.#todo, this.#why), this.#stub),
      this.#arm);
    this.root.setAttribute('role', 'status');
    this.root.hidden = true;
    this.#print();
  }

  /** `count` is how many lessons are done. `isLater` for a note after the first shift, which has no places. */
  show(card: Shown | null, count: number, isLater: boolean): void {
    if (card === null) {
      if (this.#punching === null) show(this.root, false);
      this.#next = null;
      return;
    }
    const isNew = this.root.hidden;
    show(this.root, true);
    setClass(this.root, 'later', isLater);
    setAttribute(this.#away, 'aria-label', isLater ? lessonCard.putAway : null);
    if (isNew) replay(this.root, 'laid');
    const isFewer = count < this.#punched;
    if (count > this.#punched && !isLater && this.#punching === null) {
      // Without the arm, the hole is simply there.
      this.#punching = document.documentElement.classList.contains('less-motion') ? PUNCH.bites : 0;
      this.#arm.style.setProperty('--at', String((count - 0.5) / this.#places));
      replay(this.#arm, 'reaching');
    }
    if (isFewer) this.#punched = count;
    this.#next = { card, count };
    if (this.#punching === null || isNew) this.#write(card);
    if (isFewer) this.#print();
  }

  /** How many letters there are to read. */
  get letters(): number {
    return this.#todo.textContent.length + this.#why.textContent.length;
  }

  update(seconds: number): void {
    if (this.#punching === null) return;
    const before = this.#punching;
    this.#punching += seconds;
    if (before <= PUNCH.bites && this.#punching > PUNCH.bites && this.#next) {
      this.#punched = this.#next.count;
      this.#print();
      this.#playCue('punch');
    }
    if (this.#punching <= PUNCH.gone) return;
    this.#punching = null;
    if (this.#next) this.#write(this.#next.card);
  }

  /** Whether the arm is over it. */
  get isBusy(): boolean {
    return this.#punching !== null;
  }

  #write({ id, values = {} }: Shown): void {
    const { todo, why } = texts[id];
    setText(this.#todo, fill(todo, values));
    setText(this.#why, fill(why, values));
  }

  /** The stub is drawn as one piece of paper, so that one looks through its holes. */
  #print(): void {
    const { wide, high } = STUB;
    const across = (place: number) => ((place + 0.5) / this.#places) * wide;
    const at = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => clover(across(from + i), high / 2 - 1, 7.4)).join('');
    setAttribute(this.#paper, 'd', `M0 0H${wide}V${high}H0Z${at(0, this.#punched)}`);
    setAttribute(this.#open, 'd', at(this.#punched, this.#places));
  }
}

function drawStub(): [SVGSVGElement, SVGPathElement, SVGPathElement] {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'lesson-stub');
  svg.setAttribute('viewBox', `0 0 ${STUB.wide} ${STUB.high}`);
  svg.setAttribute('aria-hidden', 'true');
  const [paper, open] = ['paper', 'open'].map((name) => {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('class', name);
    svg.append(path);
    return path;
  }) as [SVGPathElement, SVGPathElement];
  return [svg, paper, open];
}

/** What is on the way between the lessons: one line, and how much of the price is there already. */
export class ProspectLine {
  readonly root: HTMLElement;
  readonly #name = h('b');
  readonly #why = h('span');

  constructor() {
    this.root = h('div', 'prospect sheet', this.#name, this.#why, h('i', 'saved'));
    this.root.hidden = true;
  }

  show(next: { id: string; name: string; share: number } | null): void {
    show(this.root, next !== null);
    if (!next) return;
    setText(this.#name, fill(prospects.next, { name: next.name }));
    setText(this.#why, prospects.why[next.id] ?? '');
    setAttribute(this.root, 'style', `--saved:${Math.round(Math.min(1, next.share) * 100)}%`);
  }
}
