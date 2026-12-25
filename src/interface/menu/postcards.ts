import { album, fill, postcards } from '../../words/index.ts';
import type { Scene } from '../../words/index.ts';
import { h, press, setAttribute, setClass } from '../dom.ts';
import { drawIcon, drawShapes } from '../icon.ts';
import { widePicture } from '../icons/scene.ts';
import type { SceneParts } from '../icons/scene.ts';
import { scenes } from '../journal.ts';
import { drawPostmark } from '../postmark.ts';
import type { MenuLink, Page } from './menu.ts';
import { sheetPage } from './parts.ts';

/** The album: a picture on the front, and what somebody wrote on the back. */
export function postcardsPage(link: MenuLink): Page {
  const count = h('span', 'n');
  const cards = scenes.map(({ id, shows }) => {
    const { place, message } = postcards[id.replace('scene-', '') as Scene];
    const parts: SceneParts = {};
    for (const part of shows) parts[part] = true;
    const picture = drawShapes(widePicture(parts), 'view', '13 4 102 58');
    picture.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    const card = press('postcard', () => {
      if (card.classList.contains('missing')) return;
      setClass(card, 'turned', !card.classList.contains('turned'));
      link.game.playCue('press');
    },
      h('span', 'front', picture, h('b', '', place)),
      h('span', 'back', h('span', 'message', message), h('span', 'stamp', drawIcon('fares'), drawPostmark()), h('span', 'address', h('i'), h('i'), h('i'))),
      h('span', 'blank', album.notYet),
    );
    return { id, card, place };
  });
  return {
    root: sheetPage(link, 'album', album.title, [h('div', 'cards', ...cards.map(({ card }) => card))], count),
    open(state) {
      count.textContent = fill(album.count, { n: state.postcards.length });
      for (const { id, card, place } of cards) {
        const seen = state.postcards.includes(id);
        setClass(card, 'missing', !seen);
        setClass(card, 'turned', false);
        setAttribute(card, 'aria-label', seen ? place : album.notYet);
      }
    },
  };
}
