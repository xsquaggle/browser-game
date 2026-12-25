import { credits } from '../../words/index.ts';
import { h } from '../dom.ts';
import type { MenuLink, Page } from './menu.ts';
import { sheetPage } from './parts.ts';

export function creditsPage(link: MenuLink): Page {
  const staff = h('dl', 'staff', ...credits.staff.flatMap(([office, work]) => [h('dt', '', office), h('dd', '', work)]));
  const small = h('div', 'small-print', h('p', '', credits.made), ...[...credits.exceptions, ...credits.thanks].map((line) => h('p', '', line)));
  return {
    root: sheetPage(link, 'credits', credits.title, [
      h('p', 'lead', credits.intro), h('div', 'columns', staff, small), h('p', 'last', credits.last),
    ]),
  };
}
