/**
 * What an icon file in icons/ exports, and how it is drawn. Icons are flat shapes in inks
 * from the palette, on a square of 64, readable at 32 px. No outlines, no gradients.
 */

/** The inks an icon may use. Each is a colour in paper.css, and one of the palette's plates. */
export type IconInk =
  | 'bottle' | 'bottle-dark' | 'vermilion' | 'vermilion-dark' | 'brass' | 'brass-dark' | 'navy'
  | 'paper' | 'paper-dark' | 'lilac' | 'lilac-light' | 'lime' | 'meadow' | 'pine' | 'timber' | 'sky' | 'wheat' | 'plum';

/** Shapes from back to front, each an SVG path, some moved a way to the right. */
export type Icon = readonly (readonly [ink: IconInk, path: string, across?: number])[];

const files = import.meta.glob<Icon>('./icons/*.icon.ts', { eager: true, import: 'default' });
const icons = new Map(
  Object.entries(files).map(([file, icon]) => [file.slice('./icons/'.length, -'.icon.ts'.length), icon]),
);

export function iconIds(): string[] {
  return [...icons.keys()].sort();
}

/** An icon by its file name, as an element. It is a picture of something the text already names. */
export function drawIcon(id: string, className = 'icon'): SVGSVGElement {
  const icon = icons.get(id);
  if (!icon) throw new Error(`No icon "${id}" in src/interface/icons`);
  return drawShapes(icon, className);
}

export function hasIcon(id: string): boolean {
  return icons.has(id);
}

export function drawShapes(shapes: Icon, className: string, box = '0 0 64 64'): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', box);
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  addShapes(svg, shapes);
  return svg;
}

/** Draws shapes into an SVG element, all of them in `only` one ink if that is given. */
export function addShapes(into: SVGElement, shapes: Icon, only?: string): void {
  for (const [ink, d, across] of shapes) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.style.fill = only ?? `var(--${ink})`;
    if (across) path.setAttribute('transform', `translate(${across})`);
    into.append(path);
  }
}
