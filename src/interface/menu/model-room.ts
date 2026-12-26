import type { ReadonlyState } from '../../sim/index.ts';
import { firstLookOf, isAtWork, turnedOver } from '../../render/index.ts';
import type { TurntablePose } from '../../render/index.ts';
import { labels, shelves } from '../../words/index.ts';
import { h, press, setAttribute, setClass, setText, show } from '../dom.ts';
import { drawIcon, hasIcon } from '../icon.ts';
import { exhibits } from './exhibits.ts';
import type { MenuLink, Page } from './menu.ts';

const text = labels.gallery;
/** Degrees a second that the table turns by itself, until somebody takes hold of it. */
const TURNING = 14;
/** Degrees that the player can look down from, or up at what hangs, and how far past the edge. Many models have no underside. */
const STEEPEST = 80;
const BEYOND = 20;
const DRAG = 0.4;
const KEY_TURN = 15;

/** The model room: each model on a turntable, by day and by night, at work, and hanging as it does on the way home. */
export class ModelRoom implements Page {
  readonly root: HTMLElement;
  readonly #link: MenuLink;
  readonly #exhibits = exhibits();
  readonly #catalogue: HTMLElement;
  readonly #list = h('div', 'exhibits');
  readonly #entries: readonly HTMLElement[];
  /** How far down the list was when the player left. A page that is not shown forgets it. */
  #scrolled = 0;
  readonly #name = h('h2');
  readonly #description = h('p');
  readonly #switches: Record<'night' | 'hanging' | 'atWork', HTMLButtonElement>;
  readonly #varieties: HTMLElement;
  #pose: ((pose: TurntablePose) => void) | null = null;
  #at = 0;
  #variety = 0;
  #view = { turn: 0, tilt: 0, seconds: 0, hanging: false, off: undefined as number | undefined };
  /** What the player asked for with the switches. It holds for every exhibit, and wins over how a piece would start. */
  #wish: { night: boolean | null; hanging: boolean } = { night: null, hanging: false };
  #turning = true;
  #holding = false;

  constructor(link: MenuLink) {
    this.#link = link;
    this.#entries = this.#exhibits.map(({ id, name }, i) => press('exhibit', () => this.#show(i), hasIcon(id) && drawIcon(id), h('b', '', name)));
    for (const [i, entry] of this.#entries.entries()) {
      const { shelf } = this.#exhibits[i]!;
      if (shelf !== this.#exhibits[i - 1]?.shelf) this.#list.append(h('h3', 'shelf', shelves[shelf]));
      this.#list.append(entry);
    }
    const flip = (name: string, act: () => void) =>
      press('tool words', () => {
        act();
        link.game.playCue('press');
        this.#showSwitches();
      }, name);
    this.#switches = {
      atWork: flip(text.atWork, () => (this.#view.off = this.#view.off === undefined ? this.#view.seconds : undefined)),
      night: flip(text.night, () => (this.#wish.night = !this.#night)),
      hanging: flip(text.hanging, () => {
        this.#turnOver();
        // What only ever hangs says nothing about the pieces after it.
        if (!firstLookOf(this.#model).hanging) this.#wish.hanging = this.#view.hanging;
      }),
    };
    this.#varieties = h('div', 'varieties',
      press('tool', () => this.#change(-1), h('i', 'left')), press('tool', () => this.#change(1), h('i', 'right')));
    this.#varieties.children[0]!.setAttribute('aria-label', text.previous);
    this.#varieties.children[1]!.setAttribute('aria-label', text.next);

    const back = press('ticket plain back', () => link.turnTo('title'), labels.title.back, h('kbd', '', 'Esc'));
    back.dataset['first'] = '';
    const table = h('div', 'table');
    this.#catalogue = h('div', 'catalogue sheet',
      h('header', '', h('h2', '', text.title), back),
      this.#list,
      h('div', 'plaque', h('div', 'plaque-head', this.#name, this.#varieties), this.#description, h('div', 'switches', ...Object.values(this.#switches))),
    );
    this.root = h('section', 'page model-room', table, this.#catalogue);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', text.title);
    this.#listen(table);
    new ResizeObserver(() => this.#makeRoom()).observe(this.root);
  }

  /** The table stands in the middle of what the catalogue leaves free. */
  #makeRoom(): void {
    if (this.root.offsetParent === null) return;
    this.#link.game.view.setMargins({ top: 0, right: 0, bottom: 0, left: this.#catalogue.getBoundingClientRect().right });
  }

  open(): void {
    this.#show(this.#at, this.#variety);
    this.#list.scrollTop = this.#scrolled;
  }

  update(_state: ReadonlyState, seconds: number): void {
    const view = this.#view;
    const { shelf, rests } = this.#exhibits[this.#at]!;
    if (rests || view.off === undefined) view.seconds += seconds;
    // A machine turns its drum to the player when it comes to rest, whichever way up it is.
    const way = shelf === 'works' && view.hanging ? -1 : 1;
    if (this.#turning && !this.#holding && !this.#link.kept.lessMotion) view.turn += way * TURNING * seconds;
    const { turn, tilt, hanging, off } = view;
    this.#pose?.({ turn, tilt, seconds: view.seconds, hanging, off, light: this.#night ? 'night' : 'day' });
  }

  /** Land hangs below, where only the moon shines, so what hangs is seen by night unless the player says otherwise. */
  get #night(): boolean {
    return this.#wish.night ?? this.#view.hanging;
  }

  /** Turns the piece over and the view with it, so that whatever the player was looking at stays in sight. */
  #turnOver(): void {
    const { turn, tilt, hanging } = this.#view;
    Object.assign(this.#view, { turn: turnedOver(turn), tilt: -tilt, hanging: !hanging });
  }

  /** What is on the table. */
  get #model(): string {
    return this.#exhibits[this.#at]!.models[this.#variety]!;
  }

  close(): void {
    this.#scrolled = this.#list.scrollTop;
    this.#pose = null;
    this.#link.game.view.showWorld();
    this.#link.game.view.controls.enabled = false;
  }

  #show(at: number, variety = 0): void {
    const exhibit = this.#exhibits[at];
    if (!exhibit) return;
    const before = exhibit.models[at === this.#at ? this.#variety : -1];
    const model = exhibit.models[variety]!;
    // Varieties of one thing are compared from the same side. What is something else has a best side of its own.
    if (!this.#pose || before === undefined || !isVariety(before, model)) {
      Object.assign(this.#view, firstLookOf(model));
      // What was switched off before is still off, and this has not begun.
      if (this.#view.off !== undefined) this.#view.off = 0;
      if (this.#wish.hanging && exhibit.hangs && !this.#view.hanging) this.#turnOver();
    }
    this.#turning = true;
    this.#at = at;
    this.#variety = variety;
    this.#pose = this.#link.game.view.showModel(model, { working: exhibit.working });
    setText(this.#name, exhibit.name);
    setText(this.#description, exhibit.lines?.[model] ?? exhibit.description);
    show(this.#varieties, exhibit.models.length > 1);
    show(this.#switches.atWork, isAtWork(model));
    show(this.#switches.hanging, exhibit.hangs);
    for (const [i, entry] of this.#entries.entries()) {
      setClass(entry, 'chosen', i === at);
      setAttribute(entry, 'aria-pressed', String(i === at));
    }
    this.#showSwitches();
    this.update(null as never, 0);
  }

  #change(by: number): void {
    const { length } = this.#exhibits[this.#at]!.models;
    this.#show(this.#at, (this.#variety + by + length) % length);
  }

  #showSwitches(): void {
    const on = { night: this.#night, hanging: this.#view.hanging, atWork: this.#view.off === undefined };
    for (const key of ['night', 'hanging', 'atWork'] as const) setAttribute(this.#switches[key], 'aria-pressed', String(on[key]));
  }

  #listen(table: HTMLElement): void {
    const turn = (across: number, down: number) => {
      this.#turning = false;
      const view = this.#view;
      const [lowest, highest] = view.hanging ? [-STEEPEST, BEYOND] : [-BEYOND, STEEPEST];
      view.turn += across;
      view.tilt = Math.max(lowest, Math.min(highest, view.tilt + down));
    };
    table.addEventListener('pointerdown', (event) => {
      table.setPointerCapture(event.pointerId);
      this.#holding = true;
    });
    table.addEventListener('pointermove', (event) => this.#holding && turn(event.movementX * DRAG, event.movementY * DRAG));
    for (const type of ['pointerup', 'pointercancel'] as const) table.addEventListener(type, () => (this.#holding = false));
    this.root.addEventListener('keydown', (event) => {
      const across = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      const down = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
      if (across) turn(across * KEY_TURN, 0);
      if (down) this.#step(down);
      if (across || down) event.preventDefault();
    });
  }

  /** The up and down keys walk along the catalogue. */
  #step(by: number): void {
    const { length } = this.#exhibits;
    const next = (this.#at + by + length) % length;
    this.#show(next);
    const entry = this.#entries[next]!;
    entry.focus();
    entry.scrollIntoView({ block: 'nearest' });
  }
}

/** Whether two models are varieties of one, such as `tree` and `tree-2`. */
const isVariety = (a: string, b: string) => a.replace(/-\d+$/, '') === b.replace(/-\d+$/, '');
