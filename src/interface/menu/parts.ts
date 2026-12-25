import { labels } from '../../words/index.ts';
import { h, press } from '../dom.ts';
import type { MenuLink } from './menu.ts';

/** A sheet of paper in the middle of the page, with its title, something short beside that, and the way back. */
export function sheetPage(link: MenuLink, className: string, title: string, content: readonly Node[], aside?: Node): HTMLElement {
  const back = press('ticket plain back', () => link.turnTo('title'), labels.title.back, h('kbd', '', 'Esc'));
  back.dataset['first'] = '';
  const root = h('section', `page ${className}`, h('div', 'page-paper sheet', h('header', '', h('h2', '', title), aside, back), ...content));
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', title);
  return root;
}
