import { fill, laterLessons, lessonPage, lessons } from '../../words/index.ts';
import type { Lesson } from '../../words/index.ts';
import type { ReadonlyState } from '../../sim/index.ts';
import { h, press, show } from '../dom.ts';
import type { MenuLink, Page } from './menu.ts';
import { sheetPage } from './parts.ts';

/** What the first shift comes to, for reading. The rest of its notes only make sense beside the thing that they mean. */
const FIRST = ['works', 'hills', 'follow', 'ticket', 'repeat', 'drums', 'peg', 'turns'] as const;

/** All the notes from the conductor that the player has had, and a way to get them once more. */
export function lessonsPage(link: MenuLink): Page {
  const { kept } = link;
  const entry = (id: string, lesson: Lesson) => {
    const values = { name: lessonPage.anyMachine };
    const root = h('li', '', h('b', '', fill(lesson.todo, values)), h('span', '', settled(lesson.why)));
    return { id, root };
  };
  const later = Object.entries(laterLessons).map(([id, lesson]) => entry(id, lesson));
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
      h('div', 'columns',
        h('section', 'first', h('h3', '', lessonPage.first), h('ol', '', ...FIRST.map((id) => entry(id, lessons[id]).root))),
        h('section', '', h('h3', '', lessonPage.later), h('ol', '', ...later.map(({ root }) => root), more))),
      h('footer', '', again, told),
    ]),
    open(state: ReadonlyState) {
      isBeyond = state.unlocked.includes('undercroft');
      show(told, false);
      for (const { id, root } of later) show(root, kept.lessons.done.includes(id));
      show(more, later.some(({ root }) => root.hidden));
    },
  };
}

/** Without the sentences that count something at the moment at which they are shown. */
function settled(why: string): string {
  return why.split(/(?<=\.) /).filter((sentence) => !sentence.includes('{')).join(' ');
}
