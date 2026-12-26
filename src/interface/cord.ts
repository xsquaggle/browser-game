import { setAttribute } from './dom.ts';
import type { Spot } from './slip-place.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** A string from a paper to something in the works. It lies over the whole page, behind all paper. */
export class Cord {
  readonly root: SVGSVGElement;
  readonly #line: SVGPathElement;

  constructor() {
    this.root = document.createElementNS(SVG, 'svg');
    this.root.setAttribute('class', 'string');
    this.#line = document.createElementNS(SVG, 'path');
    this.root.append(this.#line);
    this.untie();
  }

  untie(): void {
    setAttribute(this.root, 'hidden', '');
  }

  /** Both ends are places on the page, in pixels. */
  tie(from: Pick<Spot, 'x' | 'y'>, to: Pick<Spot, 'x' | 'y'>): void {
    setAttribute(this.root, 'hidden', null);
    const sag = Math.max(20, Math.hypot(to.x - from.x, to.y - from.y) * 0.18);
    this.#line.setAttribute('d', `M${from.x} ${from.y}Q${(from.x + to.x) / 2} ${(from.y + to.y) / 2 + sag} ${to.x} ${to.y}`);
  }
}
