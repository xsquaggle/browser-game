import { MAIN, hasArrived } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import { Passengers, labels } from '../words/index.ts';
import type { Remark } from '../words/index.ts';
import { Board } from './board.ts';
import { Ending } from './ending.ts';
import { h, press, setAttribute, setClass, setText, show } from './dom.ts';
import { drawIcon, drawShapes } from './icon.ts';
import { carriageWindow, shedArch } from './icons/scene.ts';
import type { InterfaceLink } from './index.ts';
import { Journal } from './journal.ts';
import type { Kept } from './kept.ts';
import { MachineLabel } from './label.ts';
import { Lessons } from './lessons/lessons.ts';
import { NightLabel } from './night-label.ts';
import { steamOf } from './machines.ts';
import { Notices } from './notices.ts';
import { Nudge } from './nudge.ts';
import { Offers } from './offers.ts';
import { Opening } from './opening.ts';
import { Rack } from './rack.ts';
import { refusalText } from './refusals.ts';
import { Regulator } from './regulator.ts';
import { Scout } from './scout.ts';
import { Hint, Speech } from './slips.ts';
import { Timetable } from './timetable.ts';

/** The works are about this many times as wide as they are high. */
const WORKS_SHAPE = 1.7;

/** Everything that lies on the picture while the game is played. */
export class Hud {
  readonly root: HTMLElement;
  readonly #link: InterfaceLink;
  readonly #journal = new Journal();
  readonly #passengers = new Passengers();
  readonly #board = new Board();
  readonly #timetable: Timetable;
  readonly #rack: Rack;
  readonly #regulator: Regulator;
  readonly #offers: Offers;
  readonly #nudge = new Nudge();
  readonly #scout = new Scout();
  readonly #label: MachineLabel;
  readonly #nightLabel: NightLabel;
  readonly #notices: Notices;
  readonly #speech = new Speech();
  readonly #hint = new Hint();
  readonly #opening: Opening;
  readonly #ending: Ending;
  readonly #lessons: Lessons;
  readonly #seat: HTMLButtonElement;
  readonly #seatName = h('span');
  readonly #menu: HTMLButtonElement;
  #state: ReadonlyState | null = null;
  /** What somebody said while a scene played. */
  #unsaid: Remark | null = null;
  #speaker: string | null = null;
  /** Everything stands on the stage, above the timetable, until there is a cellar. */
  #stageOnly = true;

  constructor(parent: HTMLElement, link: InterfaceLink, kept: Kept, save: () => void, openMenu: () => void) {
    this.#link = link;
    const { builder } = link.view;
    const playCue = link.playCue.bind(link);
    const tell = (text: string) => this.#hint.tell(text);
    this.#lessons = new Lessons({ view: link.view, kept, save, playCue, tell, page: () => this.root });
    this.#notices = new Notices(kept, save, playCue);
    const dispatch: InterfaceLink['dispatch'] = (command) => {
      const result = link.dispatch(command);
      if (!result.ok) this.#notices.refused(result.reason);
      return result;
    };

    this.#timetable = new Timetable({
      dispatch,
      check: (command) => link.check(command),
      playCue,
      select: (id) => builder.select(builder.status.selected === id ? null : id),
      selectNight: () => builder.select(builder.status.selected === 'night' ? null : 'night'),
      openPlace: (id) => {
        builder.select(id);
        this.#label.turn(true);
      },
      markPeg: (column) => link.view.markPeg(column?.strip ?? MAIN, column?.peg ?? null),
    });
    this.#rack = new Rack({ dispatch, playCue, tell, choose: (kind) => builder.choose(kind), hasRoom: (kind) => this.#hasRoom(kind) });
    this.#regulator = new Regulator({ dispatch, playCue, tell });
    this.#offers = new Offers({ dispatch, playCue, tell, stationOnScreen: () => link.view.stationOnScreen() });
    const freeOnLeft = (bottom: number) => {
      const { top, left, right } = this.#timetable.root.getBoundingClientRect();
      return top < bottom ? right + left : left;
    };
    this.#label = new MachineLabel({
      dispatch,
      playCue,
      tell,
      machineOnScreen: (id) => link.view.machineOnScreen(id),
      move: (id) => this.#state && builder.pickUp(this.#state, id),
      sell: (id) => void dispatch({ type: 'remove', machineId: id }),
      another: (kind) => builder.choose(kind),
      shift: (id, by) => this.#timetable.shift(id, by),
      setAll: (id, on) => this.#timetable.setAll(id, on),
      freeOnLeft,
    });
    this.#nightLabel = new NightLabel({
      onScreen: () => link.view.machineOnScreen('night'),
      move: () => this.#state && builder.pickUp(this.#state, 'night'),
      freeOnLeft,
    });
    this.#seat = press('pass', () => this.#changePlace(),
      h('span', 'picture', drawShapes(carriageWindow, 'icon to-carriage'), drawShapes(shedArch, 'icon to-shed')), this.#seatName, h('kbd', '', 'C'));

    this.#menu = press('pass menu-button', openMenu, h('span', 'picture', drawIcon('great-wheel')));
    this.#menu.setAttribute('aria-label', labels.title.menu);
    this.#menu.title = labels.title.menu;

    this.root = h('div', 'ui',
      this.#label.tag.string,
      this.#nightLabel.tag.string,
      this.#offers.string,
      this.#lessons.pointer.root,
      h('div', 'top',
        h('div', 'top-left', this.#board.root, this.#offers.root),
        h('div', 'top-middle', this.#notices.root, this.#lessons.root),
        h('div', 'top-right', h('div', 'passes', this.#seat, this.#menu), this.#label.tag.root, this.#nightLabel.tag.root),
      ),
      h('div', 'desk',
        this.#timetable.root,
        h('div', 'middle', this.#hint.root, this.#rack.root),
        this.#regulator.root,
      ),
      this.#speech.root,
    );
    parent.append(this.root);
    this.#opening = new Opening(link.view);
    this.#ending = new Ending(parent, { dispatch, playCue, say: (line) => (line ? this.#speech.say({ ...line, seconds: Infinity }) : this.#speech.hush()) });

    // While a scene plays there is nothing to press, and Escape goes on to its end.
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.root.classList.contains('bare') || document.querySelector('dialog[open]')) return;
      if (!this.root.inert && link.view.skipEnding?.()) event.stopImmediatePropagation();
    }, { capture: true });
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'KeyF' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || this.root.inert) return;
      if (this.#label.useKey()) event.stopImmediatePropagation();
    }, { capture: true });
    // P takes all paper off the picture, and puts it back. So does Escape, before it does anything else.
    window.addEventListener('keydown', (event) => {
      const away = this.root.classList.contains('put-by');
      const pressed = event.code === 'KeyP' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !this.root.inert;
      if (!pressed && !(away && event.key === 'Escape')) return;
      setClass(this.root, 'put-by', !away);
      event.stopImmediatePropagation();
    }, { capture: true });

    // A frame later, because it changes the height of the timetable, which no observer may do while others are being told.
    const watch = new ResizeObserver(() => requestAnimationFrame(() => this.makeRoom()));
    for (const paper of [this.root, this.#board.root, this.#timetable.root, this.#regulator.root, this.#offers.root]) watch.observe(paper);
  }

  /** Tells the camera which edges are covered, so that no machine ends up under paper. */
  makeRoom(): void {
    const { width, height } = this.root.getBoundingClientRect();
    // While a scene has the picture to itself, the camera stays as it was for the papers that come back.
    if (this.root.inert || width === 0 || this.root.classList.contains('bare')) return;
    if (this.root.classList.contains('winding')) {
      this.#link.view.setMargins({ top: 0, right: 0, bottom: 0, left: 0 });
      return;
    }
    const covered = (paper: HTMLElement) => (paper.offsetParent ? paper.getBoundingClientRect() : null);
    const board = covered(this.#board.root);
    this.#timetable.fit(covered(this.#offers.root)?.bottom ?? board?.bottom ?? 0);
    const timetable = covered(this.#timetable.root);
    if (this.#stageOnly) {
      this.#link.view.setMargins({ top: board?.bottom ?? 0, right: 0, bottom: timetable ? height - timetable.top : 0, left: 0 });
      return;
    }
    const dial = covered(this.#regulator.dial);
    const passes = covered(this.#seat);
    const top = board ? board.bottom : 0;
    const desk = dial ? height - dial.top : 0;
    // A low timetable takes its room from the bottom, and a tall one from the side.
    const offers = covered(this.#offers.root)?.right ?? 0;
    const below = { top, right: 0, bottom: Math.max(desk, timetable ? height - timetable.top : 0), left: offers };
    const left = Math.max(offers, timetable?.right ?? 0);
    const beside = { top: board && board.right > left ? top : (passes?.bottom ?? 0), right: 0, bottom: desk, left };
    const room = ({ top, bottom, left }: typeof below) => Math.min((width - left) / WORKS_SHAPE, height - top - bottom);
    this.#link.view.setMargins(room(below) >= room(beside) ? below : beside);
  }

  update(state: ReadonlyState, events: readonly SimEvent[], seconds: number): void {
    // Another game, in which nobody has said that.
    if (state.tick < (this.#state?.tick ?? 0)) {
      this.#speech.hush();
      this.#unsaid = null;
      this.#nudge.forget();
    }
    this.#state = state;
    this.#journal.update(state, events);
    const { builder, director } = this.#link.view;
    const { status, peg } = builder;
    const seated = director.inside > 0.5;
    setAttribute(this.root, 'data-place', seated ? 'carriage' : 'shed');
    this.#clear(state);
    this.#ending.update(state, this.#link.view.ending);
    // Nobody is told that there is a shed before they have seen it.
    show(this.#seat, state.locomotive);
    setText(this.#seatName, seated ? labels.views.toShed : labels.views.toCarriage);

    this.#opening.update(state, events, seconds);
    const wanted = status.tool === 'place' && status.kind !== null ? steamOf(status.kind) : 0;
    this.#board.update(state, this.#journal, seconds, wanted);
    show(this.#menu, !this.#board.root.hidden);
    const strip = peg && state.machines.find(({ id }) => id === peg.machine)?.strip;
    const lit = strip ? { strip, peg: peg.peg } : null;
    // An open label works out the figures of its own machine.
    if (status.selected === null && !seated && state.arrival === 'running') this.#scout.update(state);
    this.#timetable.update(state, this.#journal, status.selected, lit, this.#scout.find);
    // Once the timetable has the rows of this game, because the camera is told how much of the page it covers.
    const stageOnly = !state.unlocked.includes('undercroft');
    if (stageOnly !== this.#stageOnly) {
      this.#stageOnly = stageOnly;
      this.makeRoom();
    }
    // Nothing is counted down that nobody can see.
    const isStaged = this.#link.view.bare === true;
    const stops = this.#regulator.update(state) || state.arrival !== 'running';
    const urgent = this.#offers.update(state, this.#journal, isStaged ? 0 : seconds);
    const nudged = this.#nudge.update([...this.#regulator.steps, ...this.#offers.steps], {
      money: state.money, rate: this.#journal.rate(state), seconds, quiet: stops || urgent || seated || isStaged || this.#lessons.asks,
    });
    this.#rack.update(state, status.tool === 'place' ? status.kind : null, stops || urgent || nudged);
    const chosen = status.tool === 'hand' ? status.selected : null;
    this.#label.update(state, this.#journal, chosen === 'night' ? null : chosen);
    this.#nightLabel.update(state, this.#journal, chosen === 'night', this.#timetable.pointedAt('night'));
    this.#notices.update(state, events, seconds, { saving: this.#link.saving.status, wait: isStaged, hold: this.#lessons.isBusy });
    const isAway = isStaged || this.root.inert || this.#notices.isShown;
    this.#lessons.update(state, this.#journal, seconds, { bay: this.#opening.bay, isAway });
    setClass(this.root, 'calm', this.#lessons.isOnlyRed);

    this.#passengers.seat = seated ? 'day' : null;
    this.#unsaid = this.#passengers.update(state, events, seconds) ?? this.#unsaid;
    if (isStaged || this.#lessons.wantsQuiet) {
      this.#speech.hush();
      if (!isStaged) this.#unsaid = null;
    }
    else if (this.#unsaid) {
      this.#speech.say(this.#unsaid);
      this.#link.view.act(this.#unsaid.voice, this.#unsaid.mood);
      this.#speaker = this.#unsaid.voice;
      this.#unsaid = null;
    }
    // The last scene has its own lines, which hang where the picture leaves room for them.
    const speaker = this.#speaker !== null && !hasArrived(state) ? this.#link.view.speakerOnScreen(this.#speaker) : null;
    this.#speech.update(seconds, speaker, () => this.#papers());
    // Before the locomotive has started nothing is explained. What does not fit is seen in the picture.
    const { spot, kind } = status;
    this.#hint.update(seconds, state.locomotive && spot && !spot.fits && spot.reason ? refusalText(spot.reason, { kind: kind ?? '', run: spot.run, short: this.#rack.short(kind) }) : null);
  }

  /** Whether a machine of this kind could stand anywhere. */
  #hasRoom(kind: string): boolean {
    return (this.#state?.strips ?? []).some(({ id: strip, path }) => path.pieces.some((piece) => piece.kind === 'run'
      && Array.from({ length: piece.sections }, (_, bay) => bay).some((bay) => this.#link.check({ type: 'place', kind, strip, run: piece.id, bay }).ok)));
  }

  /** Everything that lies on the picture and stays there for a while. */
  #papers(): DOMRect[] {
    const roots = [this.#board.root, this.#offers.root, this.#notices.root, this.#lessons.root, this.#seat, this.#menu, this.#label.tag.root, this.#nightLabel.tag.root, this.#timetable.root, this.#rack.root, this.#regulator.dial];
    return roots.map((root) => root.getBoundingClientRect()).filter(({ width }) => width > 0);
  }

  /**
   * From Stop on the station is on its way, and nobody needs the timetable or the shop. The papers
   * fold away one after another, until only the dial is left. At the station that goes too.
   */
  #clear(state: ReadonlyState): void {
    const winding = state.arrival !== 'running';
    if (winding !== this.root.classList.contains('winding')) {
      setClass(this.root, 'winding', winding);
      this.makeRoom();
    }
    setClass(this.root, 'bare', hasArrived(state) || this.#link.view.bare === true);
  }

  #changePlace(): void {
    const { director } = this.#link.view;
    if (director.mode === 'carriage') director.leaveCarriage();
    else director.enterCarriage();
  }
}
