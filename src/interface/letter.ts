import { labels } from '../words/index.ts';
import { h, press } from './dom.ts';
import { drawIcon } from './icon.ts';

export interface LetterText {
  readonly title?: string;
  readonly text: string;
}

export type Choice = readonly [label: string, act: () => void];

/** Paper with the Company's head on it. The first choice is the one it would like to be taken. */
export function writeLetter({ title, text }: LetterText, choices: readonly Choice[] = []): HTMLElement {
  const paper = h('div', 'letter-paper',
    h('div', 'letter-head', drawIcon('great-wheel'), h('span', '', labels.title.company)),
    title && h('h2', '', title),
    h('p', '', text),
  );
  if (choices.length > 0) {
    paper.append(h('div', 'choices', ...choices.map(([label, act], i) => press(i === 0 ? 'ticket plain go' : 'ticket plain', act, label))));
  }
  return paper;
}

/** A letter that the game waits behind until one of its choices is taken. `cancel` is what Escape does, if anything. */
export function openLetter(root: HTMLElement, text: LetterText, choices: readonly Choice[], cancel?: () => void): HTMLDialogElement {
  const dialog = h('dialog', 'letter');
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    cancel?.();
  });
  dialog.append(writeLetter(text, choices));
  root.append(dialog);
  dialog.showModal();
  return dialog;
}
