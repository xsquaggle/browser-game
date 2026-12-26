import { album, fill, labels, lessonPage, map as words } from '../../words/index.ts';
import { h, press, setText, show } from '../dom.ts';
import { drawIcon } from '../icon.ts';
import { drawMap } from './map.ts';
import type { MenuLink, Page, PageName } from './menu.ts';

const text = labels.title;

/** The poster that the game opens with, and the way to everything else. */
export function titlePage(link: MenuLink): Page {
  const start = press('ticket go start', () => link.close());
  start.dataset['first'] = '';
  const count = h('span', 'n');
  const row = (name: string, page: PageName, detail?: HTMLElement) => press('entry', () => link.turnTo(page), h('b', '', name), detail);
  const again = press('entry', () => link.beginAgain(), h('b', '', text.again));
  const lines = h('div', 'title-lines', ...text.name.split(' ').map((word) => h('span', '', word)));
  const mapPaper = h('div', 'map-paper');

  const poster = h('div', 'poster',
    h('div', 'company', drawIcon('great-wheel'), text.company),
    h('h1', '', lines),
    h('p', 'motto', text.motto),
    start,
    h('nav', 'entries',
      row(text.postcards, 'postcards', count),
      row(text.gallery, 'gallery'),
      row(lessonPage.title, 'lessons'),
      row(text.settings, 'settings'),
      row(text.credits, 'credits'),
      again,
    ),
  );
  const root = h('section', 'page title-page', poster, h('div', 'map sheet', h('h2', '', words.title), mapPaper));
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', text.name);

  return {
    root,
    open(state) {
      const begun = state.money > 0 || state.locomotive || state.machines.length > 0;
      setText(start, begun ? text.resume : text.board);
      show(again, begun);
      setText(count, fill(album.count, { n: state.postcards.length }));
      mapPaper.replaceChildren(...drawMap(state));
    },
  };
}
