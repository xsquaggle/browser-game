import { countrySights } from '../../sim/index.ts';
import type { ReadonlyState } from '../../sim/index.ts';
import { tuningOf } from '../names.ts';
import { fill, map as words, stations } from '../../words/index.ts';
import { drawCountry } from '../country.ts';
import { h } from '../dom.ts';
import { drawIcon } from '../icon.ts';

/** Sections of the newest country in one row. The older ones are one thin row each. */
const IN_A_ROW = 16;

/** The map of the line. Every finished country is laid on it, section by section, as it left the shed. */
export function drawMap(state: ReadonlyState): HTMLElement[] {
  const { countries } = state;
  const here = h('div', 'line-drawn', h('span', 'here', drawIcon('locomotive'), h('small', '', words.here)), h('i', 'rails'));
  if (countries.length === 0) return [here, h('p', '', state.locomotive ? words.underway : words.empty)];
  const list = h('div', 'countries', ...countries.map((country, i) => {
    const sights = countrySights(country);
    const newest = i === countries.length - 1;
    return h('figure', newest ? 'newest' : '',
      h('figcaption', '', h('b', '', stations[Math.min(i, stations.length - 1)]!)),
      drawCountry(sights, newest ? Math.max(1, Math.round(sights.length / IN_A_ROW)) : 1));
  }));
  return [list, here, h('p', '', fill(words.fares, { n: Math.round(tuningOf('arrival', 'fareBonusPerCountry') * 100) }))];
}
