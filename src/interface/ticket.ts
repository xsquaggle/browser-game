import { BARE, CELLS_PER_SECTION, MUDDLE, SNOW, STATION, sceneOf } from '../sim/index.ts';
import { h } from './dom.ts';
import { brief, signed } from './figures.ts';
import { addShapes, drawShapes } from './icon.ts';
import { sceneLayers, scenePicture } from './icons/scene.ts';
import type { SceneParts } from './icons/scene.ts';
import { box } from './icons/shapes.ts';
import { partsOf, scenes } from './journal.ts';
import type { Ticket } from './journal.ts';
import { drawPostmark } from './postmark.ts';

/** Below this cover, a part of the scene has gaps that its picture shows. */
const THIN = 0.95;
const VIEW = '0 4 64 60';
/** Paper that nothing was printed on. */
const BLANK = 'var(--blank)';
const SVG = 'http://www.w3.org/2000/svg';
let clips = 0;

/**
 * One ticket. Its shape says what went wrong without words: torn down the side for a repeat, faded
 * and punched for a view seen last lap, unprinted where trees, sheep or whatever it was have gaps,
 * blank for bare ground, misprinted for a muddle. `whole` prints bare ground as well, for a picture
 * that is compared with another one.
 */
export function drawTicket(ticket: Ticket, whole = ticket.time === 'night'): HTMLElement {
  const { scene, repeated, seen, because, change } = ticket;
  const face = h('div', 'face');
  if (scene === MUDDLE) misprint(face, showing(ticket));
  else if (scene !== BARE) face.append(print(ticket));
  else if (whole) face.append(bareGround());

  const paper = h('div', `ticket-paper by-${ticket.time}${scene === BARE ? ' bare' : ''}`, face);
  if (repeated) {
    // The paper tears a little beyond the picture, so that the tear has an edge.
    face.style.clipPath = tear(5);
    for (const picture of face.children) (picture as SVGElement).style.clipPath = tear(0);
  }
  if (seen) {
    paper.classList.add('used');
    paper.append(h('i', repeated ? 'punched aside' : 'punched'));
  }
  if (because === 'first') paper.append(drawPostmark());
  const root = h('div', 'printed-ticket', paper, h('span', 'paid n', brief(ticket.paid)));
  // A change of the pegs answers here: what the column pays now against what it paid before.
  if (change !== null && Math.abs(change) > 0.1 * Math.max(0.5, ticket.paid)) {
    root.append(h('span', `change n ${change > 0 ? 'more' : 'less'}`, signed(change)));
  }
  return root;
}

const bareGround = () => drawShapes(scenePicture({ grass: false }), '', VIEW);

/** Two prints over each other. */
function misprint(face: HTMLElement, parts: SceneParts): void {
  const plate = scenePicture(parts);
  face.append(drawShapes(plate, 'misprint-a', VIEW), drawShapes(plate, 'misprint-b', VIEW));
  face.classList.add('muddle');
}

/** The picture of how passengers saw the same place last, without snow if they take it for the same. Null if nobody has. */
export function drawBefore({ last, station, seen }: Ticket): HTMLElement | null {
  if (!last) return null;
  const scene = sceneOf(last.sight);
  const face = h('div', 'face');
  const parts = showing({ scene, snowy: last.sight.endsWith(SNOW) && !seen, cover: null, station: scene === STATION ? Math.max(1, station) : 0 });
  if (scene === MUDDLE) misprint(face, parts);
  else face.append(scene === BARE ? bareGround() : drawShapes(scenePicture(parts), '', VIEW));
  return h('div', `ticket-paper by-${last.time}${scene === BARE ? ' bare' : ''}`, face);
}

function showing({ scene, snowy, cover, station }: Pick<Ticket, 'scene' | 'snowy' | 'cover' | 'station'>): SceneParts {
  if (station > 0) return { station, snow: snowy };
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

/** What is left of a ticket that was torn for a repeat: its left half. */
function tear(edge: number): string {
  const ragged = (i: number) => 50 + edge + (i === 0 ? 0 : i % 2 === 0 ? 5 : -5);
  return `polygon(0 0, ${Array.from({ length: 7 }, (_, i) => `${ragged(i)}% ${(i / 6) * 100}%`).join(', ')}, 0 100%)`;
}
