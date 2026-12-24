import type { InterfaceLink } from './index.ts';

type Saving = InterfaceLink['saving'];

/**
 * Tells the player when a stored game cannot be used, or another tab has taken over.
 *
 * PLACEHOLDER words and looks, for the interface and writing owners to replace. The
 * moments at which it appears, and the choices it offers, are meant to stay.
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

    const startAgain = ['Start again', () => this.#saving.startFresh()] as const;
    const reload = ['Reload', () => location.reload()] as const;
    if (reason === 'damaged') this.#show('Your saved game is damaged and cannot be opened.', [startAgain]);
    if (reason === 'too-old') this.#show('Your saved game is from an older version and cannot be opened.', [startAgain]);
    if (reason === 'too-new') {
      this.#show('Your saved game is from a newer version. Reloading may fetch that version.', [reload, startAgain]);
    }
    if (reason === 'other-tab') {
      this.#show('The game is open in another tab, and goes on there.', [['Play here instead', () => location.reload()]]);
    }
  }

  #show(text: string, choices: readonly (readonly [label: string, act: () => void])[]): void {
    const dialog = document.createElement('dialog');
    dialog.style.pointerEvents = 'auto';
    // There is no way on without choosing, so Escape does not close it.
    dialog.addEventListener('cancel', (event) => event.preventDefault());
    const words = document.createElement('p');
    words.textContent = text;
    dialog.append(words);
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
