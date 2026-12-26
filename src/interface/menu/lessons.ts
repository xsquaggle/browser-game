import { fill, laterLessons, lessonPage, lessons } from '../../words/index.ts';
import type { Lesson } from '../../words/index.ts';
import type { ReadonlyState } from '../../sim/index.ts';
import { h, press, setClass, show } from '../dom.ts';
import type { MenuLink, Page } from './menu.ts';
import { sheetPage } from './parts.ts';
import { clover } from '../lessons/drawings.ts';

/**
 * What the first shift comes to, for reading, and the step after which each has been learned. The rest of its notes
 * only make sense beside the thing that they mean.
 */
const FIRST = [
  ['works', 'crank'], ['hills', 'crimper'], ['follow', 'follow'], ['ticket', 'ticket'], ['repeat', 'drums'], ['drums', 'drums'], ['peg', 'peg'], ['turns', 'turns'],
] as const;

/** All the notes from the conductor that the player has had, and a way to get them once more. */
export function lessonsPage(link: MenuLink): Page {
  const { kept } = link;
  const entry = (lesson: Lesson, id: string) => {
    const values = { name: lessonPage.anyMachine };
    const root = h('li', '', drawClover(), h('b', '', fill(lesson.todo, values)), h('span', '', settled(lesson.why)));
    return { id, root };
  };
  const first = FIRST.map(([id, step]) => entry(lessons[id], step));
  const later = Object.entries(laterLessons).map(([id, lesson]) => entry(lesson, id));
  const more = h('li', 'more', lessonPage.notYet);
  const told = h('span', 'told', lessonPage.shown);
  const again = press('ticket plain', () => {
    kept.lessons = { off: false, asked: true, done: [] };
    link.save();
    // Where the first shift is over in this game, it waits for the next.
    if (isBeyond) show(told, true);
    else link.close();
  }, lessonPage.again);
  let isBeyond = false;

  return {
    root: sheetPage(link, 'lesson-list', lessonPage.title, [
      h('h3', '', lessonPage.first), h('ol', '', ...first.map(({ root }) => root)),
      h('h3', '', lessonPage.later), h('ol', '', ...later.map(({ root }) => root), more),
      h('footer', '', again, told),
    ]),
    open(state: ReadonlyState) {
      isBeyond = state.unlocked.includes('undercroft');
      show(told, false);
      for (const { id, root } of [...first, ...later]) setClass(root, 'learned', kept.lessons.done.includes(id));
      for (const { id, root } of later) show(root, kept.lessons.done.includes(id));
      show(more, later.some(({ root }) => root.hidden));
    },
  };
}

/** Punched, or still to be. */
function drawClover(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 22');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', clover(10, 9.5, 8));
  svg.append(path);
  return svg;
}

/** Without the sentences that count something at the moment at which they are shown. */
function settled(why: string): string {
  return why.split(/(?<=\.) /).filter((sentence) => !sentence.includes('{')).join(' ');
}
