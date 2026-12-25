import { countrySights } from '../../sim/index.ts';
import type { ReadonlyState } from '../../sim/index.ts';
import { tuningOf } from '../names.ts';
import { fill, map as words, stations } from '../../words/index.ts';
import { drawCountry } from '../country.ts';
import { h } from '../dom.ts';
import { drawIcon } from '../icon.ts';

/** So few have the room to lie in two rows. */
const ROOMY = 2;

/** The map of the line. Every finished country is laid on it, section by section, as it left the shed. */
export function drawMap(state: ReadonlyState): HTMLElement[] {
  const { countries } = state;
  const here = h('div', 'line-drawn', h('span', 'here', drawIcon('locomotive'), h('small', '', words.here)), h('i', 'rails'));
  if (countries.length === 0) return [here, h('p', '', words.empty)];
  const rows = countries.length <= ROOMY ? 2 : 1;
  const list = h('div', 'countries', ...countries.map((country, i) =>
    h('figure', '',
      h('figcaption', '', h('b', '', stations[Math.min(i, stations.length - 1)]!)),
      drawCountry(countrySights(country), rows))));
  return [list, here, h('p', '', fill(words.fares, { n: Math.round(tuningOf('arrival', 'fareBonusPerCountry') * 100) }))];
}
