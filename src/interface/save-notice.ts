import { saveChoices, saveNotices } from '../words/index.ts';
import type { InterfaceLink } from './index.ts';
import { openLetter } from './letter.ts';
import type { Choice } from './letter.ts';

type Saving = InterfaceLink['saving'];

/** Tells the player when a stored game cannot be used, or another tab has taken over. There is no way on without choosing. */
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
    if (reason === null) return;

    const startAgain: Choice = [saveChoices.startAgain, () => this.#saving.startFresh()];
    const reload: Choice = [saveChoices.reload, () => location.reload()];
    const choices = {
      damaged: [startAgain],
      'too-old': [startAgain],
      'too-new': [reload, startAgain],
      'other-tab': [[saveChoices.playHere, () => location.reload()] as Choice],
    }[reason];
    this.#dialog = openLetter(this.#root, saveNotices[reason], choices);
  }
}
