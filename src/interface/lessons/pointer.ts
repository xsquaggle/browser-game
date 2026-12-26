/**
 * The red string from the conductor's card to the thing that is meant. A small thing gets a loop around it. A bay has
 * its white light already, so there the string only ends, in a knot.
 */
import { setAttribute } from '../dom.ts';
import type { Rect } from '../slip-place.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** Pixels from a loop to its knot. */
const BESIDE = 6;
/** How far the string bows, by its length. The curve itself goes half as far. */
const SLACK = 0.16;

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
    const loop = isRect(end) ? around(end, from) : null;
    const to = loop?.knot ?? (end as Point);
    const [x, y] = [to.x - from.x, to.y - from.y];
    // It hangs loosely, and always to the same side, so that it does not jump while the end moves.
    const bow = y > 0.3 * Math.abs(x) ? { x: y * SLACK, y: -x * SLACK } : { x: 0, y: Math.max(12, Math.hypot(x, y) * SLACK) };
    const string = `M${at(from)}Q${at({ x: from.x + x / 2 + bow.x, y: from.y + y / 2 + bow.y })} ${at(to)}`;
    for (const path of this.#layers) setAttribute(path, 'd', string + (loop?.path ?? ''));
    for (const path of this.#knots) setAttribute(path, 'd', `M${at(to)}h0.01`);
  }
}

/** A loop with round ends, and the knot beside it where it is nearest to the other end, clear of what is inside. */
function around({ left, top, width, height }: Rect, from: Point): { knot: Point; path: string } {
  const r = Math.min(width, height) / 2;
  const [across, down] = [width - 2 * r, height - 2 * r];
  const near = { x: Math.min(Math.max(from.x, left + r), left + r + across), y: Math.min(Math.max(from.y, top + r), top + r + down) };
  const far = Math.hypot(from.x - near.x, from.y - near.y) || 1;
  const knot = { x: near.x + ((from.x - near.x) / far) * (r + BESIDE), y: near.y + ((from.y - near.y) / far) * (r + BESIDE) };
  const path = `M${at({ x: left + r, y: top })}h${across.toFixed(1)}a${r} ${r} 0 0 1 ${r} ${r}v${down.toFixed(1)}a${r} ${r} 0 0 1 ${-r} ${r}h${(-across).toFixed(1)}a${r} ${r} 0 0 1 ${-r} ${-r}v${(-down).toFixed(1)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  return { knot, path };
}
