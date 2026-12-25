/** A finished country, laid out flat: all of its land from the station on, as a long narrow print. */
import { BARE, CELLS_PER_SECTION, CELL_LENGTH, MUDDLE, SNOW, STATION, cellCount, lookAt, mainStrip, sceneOf } from '../sim/index.ts';
import type { ReadonlyState, Sight } from '../sim/index.ts';
import { h } from './dom.ts';
import { drawShapes } from './icon.ts';
import type { Icon } from './icon.ts';
import { landPicture } from './icons/scene.ts';
import type { SceneParts } from './icons/scene.ts';
import { scenes } from './journal.ts';
import { labels } from '../words/index.ts';

const METRES_PER_MILE = 1609.344;
const METRES_PER_YARD = 0.9144;

/** What can be seen of a section once it lies still. */
function partsIn(sight: Sight): SceneParts {
  const scene = sceneOf(sight);
  const snow = sight.endsWith(SNOW);
  if (scene === STATION) return { station: labels.stationParts.length, snow };
  if (scene === BARE) return { grass: false, snow };
  if (scene === MUDDLE) return { hill: true, trees: true, houses: true, snow };
  const parts: SceneParts = { snow };
  for (const part of scenes.find(({ id }) => id === scene)?.shows ?? []) parts[part] = true;
  return parts;
}

/** What the strip shows now, from the station on. */
export function landNow(state: ReadonlyState): Sight[] {
  const main = mainStrip(state);
  const sights = Array.from({ length: cellCount(main) / CELLS_PER_SECTION }, (_, section) => lookAt(main, section).sight);
  const station = Math.max(0, sights.findIndex((sight) => sceneOf(sight) === STATION));
  return [...sights.slice(station), ...sights.slice(0, station)];
}

/** A country in so many rows, one under the other as in a book. */
export function drawCountry(sights: readonly Sight[], rows: number): HTMLElement {
  const wide = Math.ceil(sights.length / rows);
  return h('div', 'country', ...Array.from({ length: rows }, (_, row) => {
    const here = sights.slice(row * wide, (row + 1) * wide);
    const shapes = here.flatMap((sight, i): Icon =>
      landPicture(partsIn(sight)).map(([ink, path, across = 0]) => [ink, path, across + i * 64] as const));
    const land = drawShapes(shapes, 'land', `0 3 ${here.length * 64} 60`);
    // The last row ends where the country does.
    land.style.width = `${(here.length / wide) * 100}%`;
    return land;
  }));
}

/** How far that much of the strip is, in miles, and in yards for what moves less. */
export function miles(cells: number): string {
  const n = (cells * CELL_LENGTH) / METRES_PER_MILE;
  return n < 10 ? n.toFixed(1) : n.toFixed(0);
}

export function yards(cells: number): string {
  return ((cells * CELL_LENGTH) / METRES_PER_YARD).toFixed(0);
}
