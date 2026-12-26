/**
 * The red string from the conductor's card to the thing that is meant. A small thing gets a loop around it. A bay has
 * its white light already, so there the string only ends, in a knot.
 */
import { setAttribute } from '../dom.ts';
import type { Rect } from '../slip-place.ts';

const SVG = 'http://www.w3.org/2000/svg';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where it ends: a spot, or something to go around. */
export type End = Point | Rect;

const isRect = (end: End): end is Rect => 'width' in end;
const at = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

export class Pointer {
  readonly root: SVGSVGElement;
  /** From back to front: one hard shadow, a rim of paper, and the red. */
  readonly #layers: SVGPathElement[];
  readonly #knots: SVGPathElement[];

  constructor() {
    this.root = document.createElementNS(SVG, 'svg');
    this.root.setAttribute('class', 'pointer');
    this.root.setAttribute('aria-hidden', 'true');
    const layer = (name: string) => {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('class', name);
      this.root.append(path);
      return path;
    };
    [this.#layers, this.#knots] = [[], []];
    for (const name of ['shadow', 'rim', 'red']) {
      this.#layers.push(layer(name));
      this.#knots.push(layer(`${name} knot`));
    }
    this.untie();
  }

  untie(): void {
    setAttribute(this.root, 'hidden', '');
  }

  /** Both ends are in pixels of the page. */
  tie(from: Point, end: End): void {
    setAttribute(this.root, 'hidden', null);
    const loop = isRect(end) ? around(end) : null;
    const to = loop ? { x: Math.min(Math.max(from.x, loop.left + loop.r), loop.right - loop.r), y: loop.top } : (end as Point);
    const sag = Math.max(12, Math.hypot(to.x - from.x, to.y - from.y) * 0.14);
    const string = `M${at(from)}Q${at({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + sag })} ${at(to)}`;
    for (const path of this.#layers) setAttribute(path, 'd', string + (loop?.path ?? ''));
    for (const path of this.#knots) setAttribute(path, 'd', `M${at(to)}h0.01`);
  }
}

/** A loop with round ends. */
function around({ left, top, width, height }: Rect): { left: number; right: number; top: number; r: number; path: string } {
  const r = Math.min(width, height) / 2;
  const [across, down] = [width - 2 * r, height - 2 * r];
  const path = `M${at({ x: left + r, y: top })}h${across.toFixed(1)}a${r} ${r} 0 0 1 ${r} ${r}v${down.toFixed(1)}a${r} ${r} 0 0 1 ${-r} ${r}h${(-across).toFixed(1)}a${r} ${r} 0 0 1 ${-r} ${-r}v${(-down).toFixed(1)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  return { left, right: left + width, top, r, path };
}
