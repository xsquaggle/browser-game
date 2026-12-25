import { BARE, CELLS_PER_SECTION, MUDDLE } from '../sim/index.ts';
import { h } from './dom.ts';
import { brief } from './figures.ts';
import { addShapes, drawShapes } from './icon.ts';
import { sceneLayers, scenePicture } from './icons/scene.ts';
import type { SceneParts } from './icons/scene.ts';
import { box } from './icons/shapes.ts';
import { partsOf, scenes } from './journal.ts';
import type { Ticket } from './journal.ts';

/** Below this cover, a part of the scene has gaps that its picture shows. */
const THIN = 0.95;
const VIEW = '0 4 64 60';
/** Paper that nothing was printed on. */
const BLANK = '#fffaf0';
const SVG = 'http://www.w3.org/2000/svg';
let clips = 0;

/**
 * One ticket. Its shape says what went wrong without words: torn down the side for a repeat, torn
 * across with the old ticket behind it for a view seen last lap, unprinted where trees, sheep or
 * whatever it was have gaps, blank for bare ground, misprinted for a muddle.
 */
export function drawTicket(ticket: Ticket): HTMLElement {
  const { scene, repeated, seen, because, change } = ticket;
  const face = h('div', 'face');
  if (scene === MUDDLE) {
    const plate = scenePicture(showing(ticket));
    face.append(drawShapes(plate, 'misprint-a', VIEW), drawShapes(plate, 'misprint-b', VIEW));
    face.classList.add('muddle');
  } else if (scene !== BARE) {
    face.append(print(ticket));
  }

  const paper = h('div', 'ticket-paper');
  if (seen) paper.append(h('div', 'face last-lap', drawShapes(scenePicture(showing(ticket)), '', VIEW)));
  if (repeated || seen) {
    // The paper tears a little beyond the picture, so that the tear has an edge.
    face.style.clipPath = tear(repeated, seen, 5);
    for (const picture of face.children) (picture as SVGElement).style.clipPath = tear(repeated, seen, 0);
  }
  paper.append(face);
  if (because === 'first') paper.append(h('i', 'postmark'));
  const root = h('div', 'printed-ticket', paper, h('span', 'paid n', brief(ticket.paid)));
  // A change of the pegs answers here: what the column pays now against what it paid before.
  if (change !== null && Math.abs(change) > 0.1 * Math.max(0.5, ticket.paid)) {
    root.append(h('span', `change n ${change > 0 ? 'more' : 'less'}`, `${change > 0 ? '+' : '−'}${brief(change)}`));
  }
  return root;
}

function showing({ scene, snowy, cover }: Ticket): SceneParts {
  const shows = scenes.find(({ id }) => id === scene)?.shows ?? (cover ? partsOf(cover) : ['hill', 'grass', 'trees', 'sheep']);
  const parts: SceneParts = { snow: snowy };
  for (const part of shows) parts[part] = true;
  return parts;
}

/** The picture of a scene. Only what is thin on the land is thin here. */
function print(ticket: Ticket): SVGSVGElement {
  const svg = drawShapes([], '', VIEW);
  for (const { of, shapes } of sceneLayers(showing(ticket))) {
    const cover = Math.min(1, ...of.map((part) => ticket.cover?.[part] ?? 1));
    if (cover >= THIN) {
      addShapes(svg, shapes);
      continue;
    }
    addShapes(svg, shapes, BLANK);
    const clip = document.createElementNS(SVG, 'clipPath');
    clip.id = `strips-${++clips}`;
    addShapes(clip, [['paper', strips(cover)]]);
    const group = document.createElementNS(SVG, 'g');
    group.setAttribute('clip-path', `url(#${clip.id})`);
    addShapes(group, shapes);
    svg.append(clip, group);
  }
  return svg;
}

/** Eight upright strips, one for each cell of the section, without those that stayed bare. */
function strips(cover: number): string {
  const bare = Math.max(1, Math.round((1 - cover) * CELLS_PER_SECTION));
  const wide = 64 / CELLS_PER_SECTION;
  // Every third strip first, so that the gaps spread out.
  return Array.from({ length: CELLS_PER_SECTION }, (_, i) => i)
    .filter((i) => (i * 3 + 1) % CELLS_PER_SECTION >= bare)
    .map((i) => box(i * wide, 0, wide, 66))
    .join('');
}

/** What is left of a ticket: the left half if it was torn for a repeat, the upper half if it was torn for the last lap. */
function tear(side: boolean, across: boolean, edge: number): string {
  const [right, low] = [side ? 50 + edge : 100, across ? 50 + edge : 100];
  const ragged = (torn: boolean, i: number) => (torn && i > 0 ? (i % 2 === 0 ? 5 : -5) : 0);
  const teeth = Array.from({ length: 7 }, (_, i) => i);
  return `polygon(0 0, ${[
    ...teeth.map((i) => `${right + ragged(side, i)}% ${(i / 6) * low}%`),
    ...teeth.map((i) => `${right - (i / 6) * right}% ${low + ragged(across, i)}%`),
  ].join(', ')})`;
}
