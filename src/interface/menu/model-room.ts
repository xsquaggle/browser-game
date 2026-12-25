import { manifest } from '../../content/manifest.ts';
import { hasModel, varietiesOf } from '../../models/registry.ts';
import type { ReadonlyState } from '../../sim/index.ts';
import type { TurntablePose } from '../../render/index.ts';
import { labels } from '../../words/index.ts';
import { h, press, setAttribute, setClass, setText, show } from '../dom.ts';
import { drawIcon, hasIcon } from '../icon.ts';
import type { MenuLink, Page } from './menu.ts';

const text = labels.gallery;
/** Degrees a second that the table turns by itself, until somebody takes hold of it. */
const TURNING = 14;
const TILT = 14;
/** Machines are best seen from the left, over their drum. Everything else has its good side in front. */
const startOf = (exhibit: Exhibit) => ({ turn: exhibit.machine ? -24 : 44, tilt: TILT });
/** What hangs is looked up at, or the boards that it hangs from would hide it. */
const HANGING_TILT = -20;
const DRAG = 0.4;
const KEY_TURN = 15;

interface Exhibit {
  id: string;
  /** Model files: the thing itself and its varieties. */
  models: string[];
  name: string;
  description: string;
  machine: boolean;
}

/** Every entry of the manifest that has a model, machines first, as the manifest lists them. */
function exhibits(): Exhibit[] {
  return manifest
    .flatMap(({ id, kind, name, description, model }) => {
      if (typeof model !== 'string' || !hasModel(model) || typeof name !== 'string') return [];
      return [{ id, models: varietiesOf(model), name, description: typeof description === 'string' ? description : '', machine: kind === 'machine' }];
    })
    .sort((a, b) => Number(b.machine) - Number(a.machine));
}

/** The model room: each model on a turntable, by day and by night, at work, and hanging as it does on the way home. */
export class ModelRoom implements Page {
  readonly root: HTMLElement;
  readonly #link: MenuLink;
  readonly #exhibits = exhibits();
  readonly #catalogue: HTMLElement;
  readonly #list = h('div', 'exhibits');
  readonly #name = h('h2');
  readonly #description = h('p');
  readonly #switches: Record<'night' | 'hanging' | 'atWork', HTMLButtonElement>;
  readonly #varieties: HTMLElement;
  #pose: ((pose: TurntablePose) => void) | null = null;
  #at = 0;
  #variety = 0;
  #view = { turn: 0, tilt: TILT, seconds: 0, night: false, hanging: false, atWork: true };
  #turning = true;
  #holding = false;

  constructor(link: MenuLink) {
    this.#link = link;
    for (const [i, { id, name }] of this.#exhibits.entries()) {
      const entry = press('exhibit', () => this.#show(i), hasIcon(id) && drawIcon(id), h('b', '', name));
      this.#list.append(entry);
    }
    const flip = (key: 'night' | 'hanging' | 'atWork', name: string) => {
      const button = press('tool words', () => {
        this.#view[key] = !this.#view[key];
        if (key === 'hanging') this.#view.tilt = this.#view.hanging ? HANGING_TILT : TILT;
        link.game.playCue('press');
        this.#showSwitches();
      }, name);
      return button;
    };
    this.#switches = { atWork: flip('atWork', text.atWork), night: flip('night', text.night), hanging: flip('hanging', text.hanging) };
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
    this.#show(this.#at);
  }

  update(_state: ReadonlyState, seconds: number): void {
    const view = this.#view;
    if (view.atWork) view.seconds += seconds;
    if (this.#turning && !this.#holding && !this.#link.kept.lessMotion) view.turn += TURNING * seconds;
    const { turn, tilt, hanging, night } = view;
    this.#pose?.({ turn, tilt, seconds: view.seconds, hanging, light: night ? 'night' : 'day' });
  }

  close(): void {
    this.#pose = null;
    this.#link.game.view.showWorld();
    this.#link.game.view.controls.enabled = false;
  }

  #show(at: number, variety = 0): void {
    const exhibit = this.#exhibits[at];
    if (!exhibit) return;
    if (at !== this.#at || !this.#pose) Object.assign(this.#view, startOf(exhibit), this.#view.hanging && { tilt: HANGING_TILT });
    this.#turning = true;
    this.#at = at;
    this.#variety = variety;
    this.#pose = this.#link.game.view.showModel(exhibit.models[variety]!);
    setText(this.#name, exhibit.name);
    setText(this.#description, exhibit.description);
    show(this.#varieties, exhibit.models.length > 1);
    show(this.#switches.atWork, exhibit.machine);
    for (const [i, entry] of [...this.#list.children].entries()) {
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
    for (const key of ['night', 'hanging', 'atWork'] as const) setAttribute(this.#switches[key], 'aria-pressed', String(this.#view[key]));
  }

  #listen(table: HTMLElement): void {
    const turn = (across: number, down: number) => {
      this.#turning = false;
      this.#view.turn += across;
      this.#view.tilt = Math.max(-20, Math.min(80, this.#view.tilt + down));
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
    const entry = this.#list.children[next] as HTMLElement;
    entry.focus();
    entry.scrollIntoView({ block: 'nearest' });
  }
}
