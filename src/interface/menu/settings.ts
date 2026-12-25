import { labels } from '../../words/index.ts';
import { h, press, setAttribute } from '../dom.ts';
import { percent } from '../figures.ts';
import { DETAILS } from '../kept.ts';
import type { Kept } from '../kept.ts';
import type { MenuLink, Page } from './menu.ts';
import { sheetPage } from './parts.ts';

const text = labels.settings;
type Channel = keyof Kept['volumes'];

export function settingsPage(link: MenuLink): Page {
  const { kept, game } = link;

  const volume = (channel: Channel) => {
    const slider = h('input');
    const figure = h('span', 'figure n');
    Object.assign(slider, { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(kept.volumes[channel] * 100)) });
    const follow = () => {
      figure.textContent = percent(kept.volumes[channel]);
      slider.style.setProperty('--filled', percent(kept.volumes[channel]));
    };
    slider.addEventListener('input', () => {
      kept.volumes[channel] = Number(slider.value) / 100;
      game.setVolume(channel, kept.volumes[channel]);
      link.save();
      follow();
    });
    // One sound to judge by.
    slider.addEventListener('change', () => channel !== 'music' && game.playCue('lever'));
    follow();
    return h('label', 'setting', h('span', '', text[channel]), slider, figure);
  };

  const less = press('peg-switch', () => {
    kept.lessMotion = !kept.lessMotion;
    link.save();
    applySettings(link);
    game.playCue(kept.lessMotion ? 'peg-in' : 'peg-out');
    setAttribute(less, 'aria-checked', String(kept.lessMotion));
  }, h('i'));
  less.setAttribute('role', 'switch');
  less.setAttribute('aria-label', text.lessMotion);
  setAttribute(less, 'aria-checked', String(kept.lessMotion));

  const levels = DETAILS.map((detail) => {
    const level = press('tool', () => {
      kept.detail = detail;
      link.save();
      applySettings(link);
      game.playCue('press');
      showDetail();
    }, text.detailLevels[detail]);
    level.setAttribute('role', 'radio');
    return level;
  });
  const showDetail = () => levels.forEach((level, i) => setAttribute(level, 'aria-checked', String(DETAILS[i] === kept.detail)));
  showDetail();
  const choice = h('div', 'choice', ...levels);
  choice.setAttribute('role', 'radiogroup');
  choice.setAttribute('aria-label', text.detail);

  return {
    root: sheetPage(link, 'settings', text.title, [
      h('div', 'setting-list',
        volume('master'), volume('music'), volume('effects'), volume('ambience'),
        h('div', 'setting', h('span', '', text.lessMotion), less),
        h('div', 'setting', h('span', '', text.detail), choice)),
      h('dl', 'keys', ...text.keys.map(({ key, does }) => h('div', '', h('dt', '', h('kbd', '', key)), h('dd', '', does)))),
    ]),
  };
}

/** Puts into effect what is kept. Called once at the start, and after each change. */
export function applySettings({ kept, game }: Pick<MenuLink, 'kept' | 'game'>): void {
  for (const channel of Object.keys(kept.volumes) as Channel[]) game.setVolume(channel, kept.volumes[channel]);
  game.view.setDetail(kept.detail);
  game.view.director.calm = kept.lessMotion;
  document.documentElement.classList.toggle('less-motion', kept.lessMotion);
}
