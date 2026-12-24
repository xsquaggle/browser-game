import { saveChoices, saveNotices } from '../words/index.ts';
import type { InterfaceLink } from './index.ts';

type Saving = InterfaceLink['saving'];

/**
 * Tells the player when a stored game cannot be used, or another tab has taken over.
 *
 * PLACEHOLDER looks, for the interface owner to replace. The moments at which it appears, and
 * the choices it offers, are meant to stay.
 */
export class SaveNotice {
  readonly #root: HTMLElement;
  readonly #saving: Saving;
  #shown: string | null = null;
  #dialog: HTMLDialogElement | null = null;

  constructor(root: HTMLElement, saving: Saving) {
    this.#root = root;
    this.#saving = saving;
  }

  update(): void {
    const reason = this.#saving.refusal ?? (this.#saving.status === 'other-tab' ? 'other-tab' : null);
    if (reason === this.#shown) return;
    this.#shown = reason;
    this.#dialog?.remove();
    this.#dialog = null;

    const startAgain = [saveChoices.startAgain, () => this.#saving.startFresh()] as const;
    const reload = [saveChoices.reload, () => location.reload()] as const;
    if (reason === 'damaged' || reason === 'too-old') this.#show(saveNotices[reason], [startAgain]);
    if (reason === 'too-new') this.#show(saveNotices[reason], [reload, startAgain]);
    if (reason === 'other-tab') this.#show(saveNotices[reason], [[saveChoices.playHere, () => location.reload()]]);
  }

  #show(notice: { title: string; text: string }, choices: readonly (readonly [label: string, act: () => void])[]): void {
    const dialog = document.createElement('dialog');
    dialog.style.pointerEvents = 'auto';
    // There is no way on without choosing, so Escape does not close it.
    dialog.addEventListener('cancel', (event) => event.preventDefault());
    const title = document.createElement('h2');
    title.textContent = notice.title;
    const words = document.createElement('p');
    words.textContent = notice.text;
    dialog.append(title, words);
    for (const [label, act] of choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', act);
      dialog.append(button);
    }
    this.#root.append(dialog);
    dialog.showModal();
    this.#dialog = dialog;
  }
}
