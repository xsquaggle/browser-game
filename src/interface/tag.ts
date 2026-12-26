import { h, setAttribute } from './dom.ts';
import type { Spot } from './slip-place.ts';

/**
 * A luggage label, tied with a string to something in the works. It hangs on the right, and changes
 * sides when that would cover what it is about.
 */
export class Tag {
  readonly root: HTMLElement;
  /** The string. It lies over the whole page, behind all paper. */
  readonly string: SVGSVGElement;
  readonly #line: SVGPathElement;
  readonly #eyelet = h('i', 'eyelet');
  readonly #freeOnLeft: (bottom: number) => number;

  /** `freeOnLeft` says where the left side of the page is free for paper of this height that hangs from the top, in pixels. */
  constructor(paper: HTMLElement, freeOnLeft: (bottom: number) => number) {
    this.#freeOnLeft = freeOnLeft;
    this.root = h('section', 'label', paper, this.#eyelet);
    this.root.hidden = true;
    this.string = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.string.setAttribute('class', 'string');
    this.#line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    this.string.append(this.#line);
    this.untie();
  }

  untie(): void {
    setAttribute(this.string, 'hidden', '');
  }

  /** `at` is where on the page the string ends. */
  tie(at: Spot | null): void {
    if (!at?.visible) {
      this.untie();
      return;
    }
    setAttribute(this.string, 'hidden', null);
    const { left, right } = this.root.getBoundingClientRect();
    const wide = right - left;
    const onLeft = this.root.classList.contains('on-left');
    const rightEdge = innerWidth - wide * 1.12;
    if (!onLeft && at.x > rightEdge) this.root.classList.add('on-left');
    if (onLeft && at.x < wide * 1.3) this.root.classList.remove('on-left');
    if (onLeft) this.root.style.setProperty('--left', `${this.#freeOnLeft(this.root.getBoundingClientRect().bottom)}px`);
    const eyelet = this.#eyelet.getBoundingClientRect();
    const [x, y] = [eyelet.left + eyelet.width / 2, eyelet.top + eyelet.height / 2];
    const sag = Math.max(20, Math.hypot(at.x - x, at.y - y) * 0.18);
    this.#line.setAttribute('d', `M${x} ${y}Q${(x + at.x) / 2} ${(y + at.y) / 2 + sag} ${at.x} ${at.y}`);
  }
}
