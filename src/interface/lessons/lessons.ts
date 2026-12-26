/** Shows what the conductor has to say, and ties it to the thing that is meant. */
import './lessons.css';
import { MAIN, mainStrip, nextUnlock } from '../../sim/index.ts';
import type { ReadonlyState } from '../../sim/index.ts';
import type { InterfaceLink } from '../index.ts';
import type { Journal } from '../journal.ts';
import type { Kept } from '../kept.ts';
import { nameOf } from '../names.ts';
import { ConductorCard, ProspectLine } from './card.ts';
import { Course } from './course.ts';
import type { Card, Target } from './course.ts';
import { Later } from './later.ts';
import { Pointer } from './pointer.ts';
import type { End } from './pointer.ts';
import { h } from '../dom.ts';

/** The first picture of the game stands alone for so many seconds. */
const FIRST_LOOK = 3;
/** Seconds on a ticket until it counts as read. */
const TICKET_READ = 1;
/** Seconds for which nothing else may cover a card: at least, and for every letter. */
const READ = { least: 2, letter: 0.07 };
/** Seconds without a card between two lessons, for which nothing else may come up either. */
const BREATH = 4;
/** Around a loop, as a share of what is inside it, and at least so many pixels. */
const ROOM = 5;
/** The notice that says the same as the lesson about the drums. */
const SAME_AS_DRUMS = 'peg-drums';

export interface LessonsLink {
  readonly view: InterfaceLink['view'];
  readonly kept: Kept;
  save(): void;
  playCue(name: string): void;
  /** The whole page, in which the things are that a lesson can mean. */
  page(): HTMLElement;
}

export interface Around {
  /** The bay that is lit for a machine on the crane. */
  readonly bay: number | null;
  /** Something else has the picture, or this place on the page. */
  readonly isAway: boolean;
}

export class Lessons {
  readonly root: HTMLElement;
  readonly pointer = new Pointer();
  readonly #link: LessonsLink;
  readonly #card: ConductorCard;
  readonly #line = new ProspectLine();
  #course: Course;
  #later: Later;
  #shown: Card | null = null;
  /** Seconds that the present card has been up, and that the player has looked at a ticket. */
  #since = 0;
  #reading = 0;
  #isOnTicket = false;
  #looked = 0;
  /** The first shift is on, and not over. */
  #isTeaching = false;
  #tick = -1;
  #isListening = false;

  constructor(link: LessonsLink) {
    this.#link = link;
    this.#course = new Course(link.kept.lessons.done);
    this.#later = new Later(link.kept.lessons.done);
    this.#card = new ConductorCard(Course.LESSONS, (name) => link.playCue(name), () => this.#putAway());
    this.root = h('div', 'lessons', this.#card.root, this.#line.root);
  }

  /** Something is asked of the player, and nothing else should ask as well. */
  get asks(): boolean {
    const on = this.#shown?.target?.on;
    return this.#isUp && this.#shown!.idle !== true && on !== 'sheet' && on !== 'boiler';
  }

  /** The place at the top of the page is taken, and what is there wants to be read. */
  get isBusy(): boolean {
    if (!this.#shown) return this.#isTeaching && this.#since < BREATH;
    return this.#card.isBusy || this.#shown.idle !== true || this.#since < READ.least + READ.letter * this.#card.letters;
  }

  get #isUp(): boolean {
    return this.#shown !== null && !this.#card.root.hidden;
  }

  update(state: ReadonlyState, journal: Journal, seconds: number, { bay, isAway }: Around): void {
    if (state.tick < this.#tick) this.#startOver();
    this.#tick = state.tick;
    this.#listen();
    this.#looked += seconds;
    this.#reading = this.#isOnTicket ? this.#reading + seconds : 0;

    const { mode } = this.#link.view.director;
    const place = mode === 'shot' ? 'between' : mode;
    const isOn = !this.#link.kept.lessons.off && state.arrival === 'running';
    const now = { state, journal, place, bay, hasReadTicket: this.#reading >= TICKET_READ } as const;
    // Whoever has been through a whole journey knows the first shift.
    const isNew = state.countries.length === 0;
    const isTeaching = isOn && isNew && !this.#course.isOver;
    let card = isTeaching ? this.#course.update(now, seconds) : null;
    this.#isTeaching = isTeaching;
    const isLater = !isTeaching;
    if (isOn && isNew && isLater) card = this.#later.update(now, isAway ? 0 : seconds);
    if (card?.id === 'crank' && this.#looked < FIRST_LOOK && this.#course.count === 0) card = null;
    const { read } = this.#link.kept;
    if (card?.id === 'drums' && !read.includes(SAME_AS_DRUMS)) read.push(SAME_AS_DRUMS);
    this.#remember();

    this.#since = card?.id === this.#shown?.id ? this.#since + seconds : 0;
    this.#shown = card;
    this.#card.show(isAway ? null : card, this.#course.count, isLater);
    this.#card.update(seconds);
    this.#line.show(card || isAway || isTeaching || place !== 'shed' ? null : this.#prospect(state));
    this.#point();
  }

  /** What the player is saving for. It rests while a red ticket says something else, which would be a second answer. */
  #prospect(state: ReadonlyState): { id: string; name: string; share: number } | null {
    const next = nextUnlock(state);
    if (!next || !state.locomotive || mainStrip(state).joined) return null;
    if (this.#link.page().querySelector('.ticket.go:not(.covered)')) return null;
    return { id: next.id, name: nameOf(next.id), share: state.money / next.price };
  }

  #point(): void {
    const target = this.#shown?.target;
    const from = this.#isUp && !this.#card.isBusy ? this.#card.root.getBoundingClientRect() : null;
    const end = target && from ? this.#find(target) : null;
    if (!from || !end) {
      this.pointer.untie();
      return;
    }
    const x = 'width' in end ? end.left + end.width / 2 : end.x;
    const middle = from.left + from.width / 2;
    // It comes out from behind the lower edge, on the side where the thing is.
    this.pointer.tie({ x: middle + Math.max(-0.42, Math.min(0.42, (x - middle) / from.width)) * from.width, y: from.bottom - 6 }, end);
  }

  /** Where on the page that is now. Null while it cannot be seen. */
  #find(target: Target): End | null {
    const { view } = this.#link;
    switch (target.on) {
      case 'bay': {
        const spot = view.bayOnScreen(target);
        return spot?.visible ? spot : null;
      }
      case 'crank': {
        const spot = view.crankOnScreen();
        return spot?.visible ? around(spot, 0.021 * innerWidth) : null;
      }
      case 'land': {
        const [behind, middle, ahead] = [-2.5, 0, 2.5].map((by) => view.placeOnScreen(MAIN, target.place + by));
        if (!behind || !ahead || !middle?.visible) return null;
        return around(middle, Math.abs(ahead.x - behind.x) / 2);
      }
      case 'machine': {
        const spot = view.machineOnScreen(target.machine);
        return spot?.visible ? around(spot, 0.018 * innerWidth) : null;
      }
      case 'ticket': return this.#paper(`.tickets .slot[data-column='${target.column}'] .printed-ticket`);
      case 'peg': return this.#paper(`.rows .peg[data-machine='${target.machine}'][data-column='${target.column}'] i`);
      case 'seat': return this.#paper('.passes .pass:not(.menu-button)');
      case 'sheet': return this.#paper('.rack .ticket.covered');
      case 'boiler': return this.#paper('.offers .offer.go');
      case 'lever': return this.#paper('.gear');
    }
  }

  #paper(selector: string): End | null {
    const paper = this.#link.page().querySelector<HTMLElement>(selector);
    if (!paper || !paper.offsetParent) return null;
    const { left, top, width, height } = paper.getBoundingClientRect();
    return { left: left - ROOM, top: top - ROOM, width: width + 2 * ROOM, height: height + 2 * ROOM };
  }

  /** Follows which ticket the player points at, by mouse or by keyboard. */
  #listen(): void {
    if (this.#isListening) return;
    this.#isListening = true;
    const isTicket = (target: EventTarget | null) => target instanceof Element && target.closest('.tickets .slot')?.querySelector('.printed-ticket') != null;
    this.#link.page().addEventListener('pointerover', ({ target }) => (this.#isOnTicket = isTicket(target)));
    this.#link.page().addEventListener('pointerleave', () => (this.#isOnTicket = false));
  }

  /** The button on the card: no more lessons, or, after the first shift, not this one. */
  #putAway(): void {
    if (this.#course.isOver) this.#later.putAway();
    else this.#link.kept.lessons.off = true;
    this.#remember();
    this.#link.save();
    this.#link.playCue('close');
  }

  #remember(): void {
    const { kept } = this.#link;
    const done = [...this.#course.done, ...this.#later.done];
    if (done.length === kept.lessons.done.length) return;
    kept.lessons.done = done;
    this.#link.save();
  }

  /** Another game. Whoever has not come to the end of the first shift begins it again. */
  #startOver(): void {
    const { lessons } = this.#link.kept;
    if (!this.#course.isOver) lessons.done = lessons.done.filter((id) => this.#later.done.has(id));
    this.#course = new Course(lessons.done.filter((id) => !this.#later.done.has(id)));
    this.#shown = null;
    this.#since = 0;
    this.#looked = 0;
  }
}

function around({ x, y }: { x: number; y: number }, r: number): End {
  return { left: x - r, top: y - r, width: 2 * r, height: 2 * r };
}
