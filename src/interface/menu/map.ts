import type { ReadonlyState } from '../../sim/index.ts';
import { map as words } from '../../words/index.ts';
import { h } from '../dom.ts';
import { drawIcon } from '../icon.ts';

/** The map of the line. Every finished country is laid on it, section by section, as it left the shed. */
export function drawMap(_state: ReadonlyState): HTMLElement[] {
  return [
    h('div', 'line-drawn', h('span', 'here', drawIcon('locomotive'), h('small', '', words.here)), h('i', 'rails')),
    h('p', '', words.empty),
  ];
}
