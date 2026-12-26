/**
 * Everything the player can read or set apart from the game: the title page with the map, the
 * postcards, the model room, the settings and the credits. The works carry on behind it.
 */
import './menu.css';
import type { ReadonlyState } from '../../sim/index.ts';
import type { InterfaceLink } from '../index.ts';
import type { Kept } from '../kept.ts';
import { h, show } from '../dom.ts';
import { creditsPage } from './credits.ts';
import { lessonsPage } from './lessons.ts';
import { ModelRoom } from './model-room.ts';
import { postcardsPage } from './postcards.ts';
import { settingsPage } from './settings.ts';
import { titlePage } from './title.ts';

export type PageName = 'title' | 'postcards' | 'gallery' | 'lessons' | 'settings' | 'credits';

export interface Page {
  readonly root: HTMLElement;
  /** Called when the page is turned to, and on every frame while it is open. */
  open?(state: ReadonlyState): void;
  update?(state: ReadonlyState, seconds: number): void;
  close?(): void;
}

/** What the pages may ask of the menu around them. */
export interface MenuLink {
  readonly game: InterfaceLink;
  readonly kept: Kept;
  save(): void;
  turnTo(page: PageName): void;
  close(): void;
  /** Gives up the present journey, after asking. */
  beginAgain(): void;
}

interface Behind {
  readonly root: HTMLElement;
  /** Tells the camera again which part of the page the game's own paper covers. */
  makeRoom(): void;
}

export class Menu {
  readonly root = h('div', 'menu');
  readonly #game: InterfaceLink;
  readonly #pages: Record<PageName, Page>;
  /** The paper on the game, which cannot be reached while the menu is open. */
  readonly #behind: Behind;
  #open: PageName | null = null;
  #state: ReadonlyState | null = null;
  /** What had the keyboard before a page was turned to, for the way back. */
  #cameFrom: Element | null = null;

  constructor(parent: HTMLElement, behind: Behind, link: Omit<MenuLink, 'turnTo' | 'close'>) {
    this.#game = link.game;
    this.#behind = behind;
    const own: MenuLink = { ...link, turnTo: (page) => this.open(page), close: () => this.close() };
    this.#pages = {
      title: titlePage(own),
      postcards: postcardsPage(own),
      gallery: new ModelRoom(own),
      lessons: lessonsPage(own),
      settings: settingsPage(own),
      credits: creditsPage(own),
    };
    for (const page of Object.values(this.#pages)) {
      page.root.hidden = true;
      this.root.append(page.root);
    }
    this.root.hidden = true;
    parent.append(this.root);

    const root = document.documentElement;
    window.addEventListener('keydown', () => root.classList.add('by-key'), { capture: true });
    window.addEventListener('pointerdown', () => root.classList.remove('by-key'), { capture: true });

    // Before the game's own keys, which must not hear any of this.
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (this.#open === null) {
        if (!this.#nothingToCancel()) return;
        this.open('title');
      } else if (this.#open === 'title') this.close();
      else this.open('title');
      event.stopPropagation();
      event.preventDefault();
    }, { capture: true });
  }

  get isOpen(): boolean {
    return this.#open !== null;
  }

  open(name: PageName): void {
    if (this.#open === name) return;
    const before = this.#open;
    if (before === null) this.#cameFrom = null;
    else if (before === 'title') this.#cameFrom = document.activeElement;
    this.#leavePage();
    this.#open = name;
    this.root.dataset['page'] = name;
    this.root.hidden = false;
    this.#behind.root.inert = true;
    this.#behind.root.style.visibility = 'hidden';
    this.#game.view.controls.enabled = false;
    this.#game.view.builder.cancel();
    const page = this.#pages[name];
    page.root.hidden = false;
    if (this.#state) page.open?.(this.#state);
    const back = name === 'title' && this.#cameFrom instanceof HTMLElement ? this.#cameFrom : page.root.querySelector<HTMLElement>('[data-first]');
    back?.focus({ preventScroll: true });
    if (before !== null) this.#game.playCue('open');
  }

  close(): void {
    if (this.#open === null) return;
    this.#leavePage();
    this.#open = null;
    this.root.hidden = true;
    this.#behind.root.inert = false;
    this.#behind.root.style.visibility = '';
    this.#behind.makeRoom();
    this.#game.view.controls.enabled = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.#game.playCue('close');
  }

  update(state: ReadonlyState, seconds: number): void {
    const first = this.#state === null;
    this.#state = state;
    show(this.root, this.#open !== null);
    if (this.#open === null) return;
    const page = this.#pages[this.#open];
    if (first) page.open?.(state);
    page.update?.(state, seconds);
  }

  #leavePage(): void {
    if (this.#open === null) return;
    const page = this.#pages[this.#open];
    page.close?.();
    page.root.hidden = true;
  }

  /** Escape first puts away what is in hand, or closes a label, or leaves the carriage. */
  #nothingToCancel(): boolean {
    const { builder, director } = this.#game.view;
    return builder.status.tool === 'hand' && builder.status.selected === null && director.mode === 'shed';
  }
}
