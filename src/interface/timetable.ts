/**
 * The timetable in the bottom left corner. Its last row holds the tickets, one for each of the
 * last eight sections that passed the window. Once there are peg drums, every machine is a
 * row above it, in the order in which the strip calls at them, and a peg says that a section
 * stops there. So a poor ticket is explained by looking up its column. The machines behind the
 * mountains come first and keep columns of their own, because their land is another land. Under the
 * tickets hang those of the night carriage, for the same land on its way home.
 */
import { BARE, MAIN, MOUNTAINS, MUDDLE, PEGS, bayPlace, pegAt } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState } from '../sim/index.ts';
import { h, press, replay, setAttribute, setClass, setStyle, setText, show } from './dom.ts';
import { fill, labels } from '../words/index.ts';
import { brief, fine } from './figures.ts';
import { canCarry } from './fitting.ts';
import { drawIcon, drawShapes } from './icon.ts';
import { carriageWindow } from './icons/scene.ts';
import { signOf } from './icons/signs.ts';
import { newness, reasonFor } from './journal.ts';
import type { Cause, Journal, Mark, Ticket, Time } from './journal.ts';
import { bayName, nameOf } from './names.ts';
import { drawReturn, isReturn } from './return-ticket.ts';
import type { Find } from './scout.ts';
import { ShaftLever, hasShafts } from './shafts.ts';
import type { ShaftLink } from './shafts.ts';
import { drawTicket } from './ticket.ts';

/** A loss is named from this share of what could be earned. */
const WORTH_NAMING = 0.06;
/** Below this share of the best that it has been, nobody should read that all is well. */
const WELL_BELOW = 0.6;
/** From this share of cells on, something a machine did not do is worth showing on its peg. */
const WORTH_SHOWING = 0.1;
/** Heights in rem, as in paper.css: a row, and the line that counts hidden ones. And how many rows there may be. */
const ROOM = { row: 2.6, line: 1.35, gap: 0.9, least: 4, most: 9 };

export interface TimetableLink extends ShaftLink {
  select(machineId: number): void;
  selectNight(): void;
  /** Opens the machine at the place where its fitting sits. */
  openPlace(machineId: number): void;
  /** Lights up the sections of land that a column belongs to, or none. */
  markPeg(column: Column | null): void;
}

/** One peg of eight, on the land of one strip. */
export interface Column {
  readonly strip: string;
  readonly peg: number;
}

type ReadonlyMachine = DeepReadonly<Machine>;

/** Eight tickets side by side, and beside them whose they are and the scene that passed last. */
interface TicketRow {
  root: HTMLElement;
  slots: HTMLElement[];
  scene: HTMLElement;
  printed: (number | null)[];
}

interface Row {
  kind: string;
  strip: string;
  root: HTMLElement;
  where: HTMLElement;
  /** Where its fitting sits, or could. */
  place: HTMLButtonElement;
  pegs: HTMLButtonElement[];
}

/** The rows of the machines on one run, beside the shaft that drives them. */
interface Group {
  root: HTMLElement;
  rows: HTMLElement;
  lever: ShaftLever | null;
}

export class Timetable {
  readonly root: HTMLElement;
  readonly #link: TimetableLink;
  readonly #rows = new Map<number, Row>();
  readonly #groups = new Map<string, Group>();
  /** The lever under the pointer, or with the focus. */
  #lever: ShaftLever | null = null;
  readonly #grid = h('div', 'rows');
  readonly #tickets: Readonly<Record<Time, TicketRow>>;
  readonly #night: HTMLButtonElement;
  /** Both halves of the ticket under the pointer. */
  readonly #return = h('div', 'pulled-out');
  #pulled: number | null = null;
  readonly #lead = h('b', 'lead');
  readonly #sentence = h('span', 'sentence');
  readonly #sign = h('i', 'sign');
  readonly #line = h('div', 'line', this.#sign, this.#lead, this.#sentence);
  #signed: Cause | null = null;
  readonly #more = { above: h('span', 'above'), below: h('span', 'below') };
  /** Beside the count of hidden rows: what was found, if it cannot be seen in its row. */
  readonly #told = h('span', 'told n');
  readonly #scroll = h('button', 'beyond', this.#more.above, this.#told, this.#more.below);
  /** The machine of the peg under the pointer, and nothing for a ticket. */
  #pointed: { column: Column; machine: number | null; time: Time } | null = null;
  #machines: readonly ReadonlyMachine[] = [];
  /** While the pointer is held down, every peg it crosses is turned to this. */
  #painting: boolean | null = null;
  #column: Column | null = null;
  #sceneColumn: Column | null = null;
  #find: Find | null = null;
  #counted = true;
  /** Whether the pointer is on the place where that part would go. */
  #asks = false;
  #order = '';

  constructor(link: TimetableLink) {
    this.#link = link;
    this.#night = press('stop', () => link.selectNight());
    this.#tickets = {
      day: makeTickets('day', h('span', 'stop'), drawShapes(carriageWindow, 'icon'), labels.pegs.window),
      night: makeTickets('night', this.#night, drawIcon('night-carriage'), labels.night.row),
    };
    show(this.#tickets.night.root, false);
    show(this.#return, false);
    this.#line.setAttribute('role', 'status');
    this.root = h('section', 'timetable sheet', this.#grid, this.#scroll, this.#tickets.day.root, this.#tickets.night.root, this.#return, this.#line);
    this.root.setAttribute('aria-label', labels.pegs.timetable);
    this.root.hidden = true;
    this.#listen();
  }

  /** `chosen` is the machine whose label is open. `lit` is a column pointed at in the scene. `find` is where a part would help the most. */
  update(state: ReadonlyState, journal: Journal, chosen: number | 'night' | null, lit: Column | null, find: Find | null): void {
    if (find !== this.#find) this.#counted = false;
    this.#find = find;
    show(this.root, journal.tickets.some((ticket) => ticket !== null && ticket.scene !== 'bare') || state.locomotive);
    this.#showRows(state, journal, chosen);
    setClass(this.root, 'has-night', state.night !== null);
    show(this.#tickets.night.root, state.night !== null);
    setClass(this.#tickets.night.root, 'chosen', chosen === 'night');
    this.#showTickets(this.#tickets.day, journal.tickets, journal.latest);
    this.#showTickets(this.#tickets.night, journal.nights, journal.latestNight);
    this.#showReturn(journal);
    this.#showLine(state, journal);
    if (!isSame(lit, this.#sceneColumn)) {
      this.#sceneColumn = lit;
      this.#lightColumn(lit, false);
    }
  }

  #showRows(state: ReadonlyState, journal: Journal, chosen: number | 'night' | null): void {
    const stripOf = (machine: ReadonlyMachine) => state.strips.find(({ id }) => id === machine.strip)!;
    const place = (machine: ReadonlyMachine) => bayPlace(stripOf(machine).path, machine.run, machine.bay) ?? 0;
    const on = (id: string) => state.machines.filter(({ strip }) => strip === id).sort((a, b) => place(a) - place(b));
    // A borrowed shaft brings the rows before the pegs can be moved, because its levers stand beside them.
    const isFixed = !state.unlocked.includes('peg-drums');
    const withShafts = hasShafts(state);
    this.#machines = isFixed && !withShafts ? [] : [...on(MOUNTAINS), ...on(MAIN)];

    // The kind is part of it, because another game can use the same id for another machine.
    const order = this.#machines.map(({ id, kind, strip }) => `${id} ${kind} ${strip}`).join();
    if (order !== this.#order) {
      this.#order = order;
      for (const [id, { root, kind, strip }] of this.#rows) {
        if (this.#machines.some((machine) => machine.id === id && machine.kind === kind && machine.strip === strip)) continue;
        root.remove();
        this.#rows.delete(id);
      }
      for (const machine of this.#machines) {
        let row = this.#rows.get(machine.id);
        if (!row) this.#rows.set(machine.id, (row = this.#makeRow(machine)));
        this.#groupOf(machine).rows.append(row.root);
      }
      // In the order in which the strip runs through them.
      this.#grid.append(...new Set(this.#machines.map((machine) => this.#groupOf(machine).root)));
      for (const [key, { root, rows, lever }] of this.#groups) {
        if (rows.childElementCount > 0) continue;
        root.remove();
        this.#groups.delete(key);
        if (lever === this.#lever) this.#lever = null;
      }
      this.#light();
      this.#countHidden();
    }

    if (!this.#counted) this.#countHidden();

    setClass(this.root, 'has-shafts', withShafts);
    setClass(this.root, 'fixed', isFixed);
    if (withShafts) for (const { lever } of this.#groups.values()) lever?.update(state, lever.run === this.#find?.place);

    const hasPlaces = this.#machines.some(({ kind }) => canCarry(state, kind));
    setClass(this.root, 'has-places', hasPlaces);
    for (const machine of this.#machines) {
      const row = this.#rows.get(machine.id)!;
      const find = this.#find?.place === machine.id ? this.#find : null;
      if (hasPlaces) showPlace(row.place, machine, canCarry(state, machine.kind), find?.part ?? null);
      const asks = machine.fitting === 'feeler';
      const now = pegAt(stripOf(machine), place(machine));
      const marks = journal.marksOf(machine.id);
      setClass(row.root, 'chosen', machine.id === chosen);
      setText(row.where, find ? gainOf(find) : bayName(machine));
      setClass(row.where, 'gain', find !== null);
      for (const [column, peg] of row.pegs.entries()) {
        const isIn = machine.pegs[column]!;
        setAttribute(peg, 'aria-checked', String(isIn));
        setClass(peg, 'now', column === now);
        setClass(peg, 'asks', asks);
        if (peg.disabled !== isFixed) peg.disabled = isFixed;
        showMark(peg, isIn ? (marks[column] ?? null) : null);
      }
    }
  }

  #groupOf({ strip, run }: ReadonlyMachine): Group {
    const key = `${strip} ${run}`;
    let group = this.#groups.get(key);
    if (!group) {
      const lever = ShaftLever.for(strip, run, this.#link, (pointed) => (this.#lever = pointed));
      const rows = h('div');
      group = { root: h('div', 'run', lever?.root ?? h('div', 'shaft none'), rows), rows, lever };
      this.#groups.set(key, group);
    }
    return group;
  }

  #makeRow(machine: ReadonlyMachine): Row {
    const name = h('span', 'name', nameOf(machine.kind));
    const where = h('small');
    const stop = h('button', 'stop', drawIcon(machine.kind), name, where);
    stop.type = 'button';
    stop.addEventListener('click', (event) => {
      if (event.detail > 0) stop.blur();
      this.#link.select(machine.id);
    });
    const place = h('button', 'place');
    place.type = 'button';
    for (const type of ['pointerenter', 'focus']) place.addEventListener(type, () => (this.#asks = this.#find?.place === machine.id));
    for (const type of ['pointerleave', 'blur']) place.addEventListener(type, () => (this.#asks = false));
    place.addEventListener('click', (event) => {
      if (event.detail > 0) place.blur();
      this.#link.openPlace(machine.id);
    });
    const pegs = Array.from({ length: PEGS }, (_, column) => {
      const peg = h('button', 'peg', h('i'));
      peg.type = 'button';
      peg.dataset['column'] = String(column);
      peg.dataset['machine'] = String(machine.id);
      peg.setAttribute('role', 'checkbox');
      peg.setAttribute('aria-label', `${nameOf(machine.kind)} ${column + 1}`);
      // One stop for the Tab key per row. The arrows go on from there.
      peg.tabIndex = column === 0 ? 0 : -1;
      return peg;
    });
    const { kind, strip } = machine;
    return { kind, strip, root: h('div', strip === MAIN ? 'row' : 'row far', stop, place, ...pegs), where, place, pegs };
  }

  /** Of the ticket under the pointer: its column, if it is one of this time. */
  pointedAt(time: Time): number | null {
    return this.#pointed?.machine === null && this.#pointed.time === time ? this.#pointed.column.peg : null;
  }

  #showTickets({ slots, scene, printed }: TicketRow, tickets: Journal['tickets'], latest: number): void {
    for (const [column, ticket] of tickets.entries()) {
      const slot = slots[column]!;
      setClass(slot, 'latest', column === latest);
      if (printed[column] === (ticket?.serial ?? null)) continue;
      const first = printed[column] === null;
      printed[column] = ticket?.serial ?? null;
      slot.replaceChildren(ticket ? drawTicket(ticket) : h('i', 'no-ticket'));
      if (ticket && !first) replay(slot, 'fresh');
      if (ticket?.because === 'first') this.#link.playCue('stamp');
    }
    const shown = tickets[this.pointedAt(slots === this.#tickets.night.slots ? 'night' : 'day') ?? latest];
    setText(scene, shown ? sceneName(shown.scene) : labels.pegs.nothingYet);
  }

  /** Pulls the ticket under the pointer out of its row, with the other half to compare it with. */
  #showReturn(journal: Journal): void {
    const ticket = this.#ticketUnder(journal);
    const shown = ticket && isReturn(ticket) ? ticket : null;
    show(this.#return, shown !== null);
    if (this.#pulled === (shown?.serial ?? null)) return;
    this.#pulled = shown?.serial ?? null;
    if (!shown) return;
    this.#return.replaceChildren(drawReturn(shown));
  }

  #ticketUnder({ tickets, nights }: Journal): Ticket | null {
    if (this.#pointed?.machine !== null) return null;
    const { column, time } = this.#pointed;
    return (time === 'day' ? tickets : nights)[column.peg] ?? null;
  }

  /** One line under it all: about what is pointed at, or else what costs the most right now. */
  #showLine(state: ReadonlyState, journal: Journal): void {
    const { lead, sentence, loss = null } = this.#lineFor(state, journal);
    setText(this.#lead, lead);
    setText(this.#sentence, sentence);
    if (loss !== this.#signed) {
      this.#signed = loss;
      this.#sign.replaceChildren(...(loss ? [drawShapes(signOf(loss), 'icon', '0 0 16 20')] : []));
    }
  }

  #lineFor(state: ReadonlyState, journal: Journal): { lead: string; sentence: string; loss?: Cause } {
    if (this.#lever) return { lead: this.#lever.title, sentence: this.#lever.sentence(state, this.#machines) };
    if (this.#asks && this.#find?.part) return { lead: nameOf(this.#find.part), sentence: fill(labels.shafts.gain, { n: fine(this.#find.gain) }) };
    if (this.#pointed) {
      const { column, machine: id } = this.#pointed;
      const machine = this.#machines.find((each) => each.id === id);
      if (machine) {
        const on = machine.pegs[column.peg]!;
        const words = machine.fitting === 'plough' ? labels.pegs.plough : labels.pegs[machine.kind as 'crimper'];
        const mark = journal.marksOf(machine.id)[column.peg] ?? null;
        return { lead: on ? words.peg : words.gap, sentence: labels.machineStatus[on ? statusOf(mark) : 'off'] };
      }
      const ticket = this.#ticketUnder(journal);
      if (ticket) {
        const [news, reason] = [newness(ticket), reasonFor(ticket)];
        return { lead: news && news !== reason ? labels.ticketLeads[news] : '', sentence: labels.ticketReasons[reason] };
      }
    }
    const losses = journal.losses(state);
    const [worst] = losses;
    const rate = journal.rate(state);
    const could = losses.reduce((sum, { perMinute }) => sum + perMinute, rate);
    // With nothing but bare ground there is no better ticket to compare it with, only better days.
    if (journal.tickets.every((ticket) => ticket?.scene === BARE) && rate < journal.best * WELL_BELOW) {
      return { lead: '', sentence: fill(labels.losses.bare, { n: fine(journal.best - rate) }), loss: 'bare' };
    }
    if (!worst || worst.perMinute < could * WORTH_NAMING) {
      if (journal.latest < 0) return { lead: '', sentence: '' };
      return { lead: '', sentence: rate < journal.best * WELL_BELOW ? fill(labels.losses.less, { n: fine(journal.best) }) : labels.losses.none };
    }
    return { lead: '', sentence: fill(labels.losses[worst.cause], { n: fine(worst.perMinute) }), loss: worst.cause };
  }

  /** Shows as many rows as fit under `top`, the lower edge of the papers above it. */
  fit(top: number): void {
    if (!this.root.offsetParent) return;
    const { bottom, height } = this.root.getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const line = this.#scroll.hidden ? 0 : this.#scroll.offsetHeight;
    const room = bottom - top - ROOM.gap * rem - (height - this.#grid.offsetHeight - line);
    const all = this.#grid.scrollHeight <= room;
    const rows = Math.floor((room - (all ? 0 : ROOM.line * rem)) / (ROOM.row * rem));
    setStyle(this.root, '--rows', String(Math.max(ROOM.least, Math.min(ROOM.most, rows))));
  }

  /** Rows that do not fit are counted at the edge that they lie behind. */
  #countHidden(): void {
    const { scrollTop, clientHeight, scrollHeight } = this.#grid;
    const rows = this.#machines.length;
    const height = scrollHeight / Math.max(1, rows);
    const above = rows && clientHeight ? Math.round(scrollTop / height) : 0;
    const below = rows && clientHeight ? Math.round((scrollHeight - clientHeight - scrollTop) / height) : 0;
    setText(this.#more.above, above > 0 ? String(above) : '');
    setText(this.#more.below, below > 0 ? String(below) : '');
    this.#tellFind(above, rows - below);
    show(this.#scroll, above + below > 0 || this.#told.childElementCount > 0);
    this.#counted = true;
  }

  /** Says what was found, if its row is not one of those in sight. A shaft is always told, because it has no room for a figure beside it. */
  #tellFind(from: number, to: number): void {
    const find = this.#find;
    const row = this.#machines.findIndex((machine) => isAbout(find, machine));
    const isTold = find !== null && row >= 0 && (find.part === null || row < from || row >= to);
    this.#told.replaceChildren(...(isTold ? [h('i', find.part ? 'part' : 'lever', ...(find.part ? [drawIcon(find.part)] : [h('i'), h('i')])), gainOf(find)] : []));
    setAttribute(this.#told, 'data-side', row < from ? 'above' : 'below');
  }

  #listen(): void {
    this.#scroll.type = 'button';
    this.#scroll.tabIndex = -1;
    this.#scroll.addEventListener('click', () => {
      const { scrollTop, clientHeight, scrollHeight } = this.#grid;
      const found = this.#told.childElementCount > 0 && this.#machines.find((machine) => isAbout(this.#find, machine));
      if (found) this.#rows.get(found.id)!.root.scrollIntoView({ block: 'nearest' });
      else this.#grid.scrollTo({ top: scrollTop + clientHeight >= scrollHeight - 2 ? 0 : scrollHeight });
      this.#scroll.blur();
    });
    this.#grid.addEventListener('scroll', () => this.#countHidden());
    // The line changes the height of the sheet, which no observer may do while others are being told.
    new ResizeObserver(() => requestAnimationFrame(() => this.#countHidden())).observe(this.#grid);

    const pegOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('.peg') : null);
    const point = (target: EventTarget | null) => {
      const cell = target instanceof Element ? target.closest<HTMLElement>('[data-column]') : null;
      const peg = cell ? Number(cell.dataset['column']) : null;
      const machine = pegOf(target)?.dataset['machine'];
      const id = machine === undefined ? null : Number(machine);
      const column = peg === null ? null : { strip: (id !== null && this.#rows.get(id)?.strip) || MAIN, peg };
      this.#pointed = column && { column, machine: id, time: cell!.dataset['time'] === 'night' ? 'night' : 'day' };
      this.#lightColumn(column, true);
    };

    this.root.addEventListener('pointerdown', (event) => {
      const peg = pegOf(event.target);
      if (!peg || event.button !== 0) return;
      // Without this the first peg would keep the pointer to itself, and a drag would paint nothing.
      peg.releasePointerCapture(event.pointerId);
      this.#painting = peg.getAttribute('aria-checked') !== 'true';
      this.#turn(peg, this.#painting);
      event.preventDefault();
    });
    this.root.addEventListener('pointerover', (event) => {
      point(event.target);
      const peg = pegOf(event.target);
      if (peg && this.#painting !== null) this.#turn(peg, this.#painting);
    });
    this.root.addEventListener('pointerleave', () => point(null));
    this.root.addEventListener('focusin', (event) => point(event.target));
    this.root.addEventListener('focusout', () => point(null));
    for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, () => (this.#painting = null));

    this.root.addEventListener('keydown', (event) => {
      const peg = pegOf(event.target);
      if (!peg || event.ctrlKey || event.metaKey || event.altKey) return;
      if (this.#useKey(peg, event)) {
        event.preventDefault();
        event.stopPropagation();
      }
    });
  }

  /** The keyboard on a peg: arrows walk, Shift with an arrow moves the whole pattern along. */
  #useKey(peg: HTMLElement, event: KeyboardEvent): boolean {
    const id = Number(peg.dataset['machine']);
    const column = Number(peg.dataset['column']);
    if (event.key === ' ' || event.key === 'Enter') {
      this.#turn(peg, peg.getAttribute('aria-checked') !== 'true');
      return true;
    }
    const across = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const down = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!across && !down) return false;
    if (across && event.shiftKey) {
      this.shift(id, across);
      return true;
    }
    const ids = this.#machines.map((machine) => machine.id);
    const row = this.#rows.get(ids[(ids.indexOf(id) + down + ids.length) % ids.length]!);
    row?.pegs[(column + across + PEGS) % PEGS]!.focus();
    return true;
  }

  /** Moves a machine's whole pattern one section later (1) or earlier (-1). */
  shift(machineId: number, by: 1 | -1): void {
    const pegs = this.#machines.find(({ id }) => id === machineId)?.pegs;
    if (pegs) this.#setPegs(machineId, pegs.map((_, i) => pegs[(i - by + PEGS) % PEGS]!), 'peg-in');
  }

  setAll(machineId: number, on: boolean): void {
    this.#setPegs(machineId, new Array<boolean>(PEGS).fill(on), on ? 'peg-in' : 'peg-out');
  }

  #turn(peg: HTMLElement, on: boolean): void {
    const id = Number(peg.dataset['machine']);
    const column = Number(peg.dataset['column']);
    const pegs = this.#machines.find((machine) => machine.id === id)?.pegs;
    if (!pegs || pegs[column] === on) return;
    this.#setPegs(id, pegs.map((was, i) => (i === column ? on : was)), on ? 'peg-in' : 'peg-out');
    replay(peg, 'turned');
  }

  #setPegs(machineId: number, pegs: boolean[], cue: string): void {
    const { ok } = this.#link.dispatch({ type: 'set-pegs', machineId, pegs });
    this.#link.playCue(ok ? cue : 'refuse');
    // Two pegs can be crossed within one frame, before the new state has been handed over.
    if (ok) this.#machines = this.#machines.map((machine) => (machine.id === machineId ? { ...machine, pegs } : machine));
  }

  /** `tell` passes it on to the scene, unless the scene is where it came from. */
  #lightColumn(column: Column | null, tell: boolean): void {
    const isNew = !isSame(column, this.#column);
    this.#column = column;
    this.#light();
    if (tell && isNew) this.#link.markPeg(column);
  }

  #light(): void {
    const isLit = (strip: string, peg: number) => isSame({ strip, peg }, this.#column);
    for (const { strip, pegs } of this.#rows.values()) pegs.forEach((peg, i) => setClass(peg, 'lit', isLit(strip, i)));
    // A peg is about both rows. A ticket is not about the one over or under it, which is another piece of land.
    const only = this.#pointed?.machine === null ? this.#pointed.time : null;
    for (const [time, { slots }] of Object.entries(this.#tickets)) {
      slots.forEach((slot, i) => setClass(slot, 'lit', (only === null || only === time) && isLit(MAIN, i)));
    }
  }
}

function makeTickets(time: Time, head: HTMLElement, icon: SVGSVGElement, name: string): TicketRow {
  const scene = h('small');
  head.append(icon, h('b', 'name', name), scene);
  const slots = Array.from({ length: PEGS }, (_, column) => {
    const slot = h('div', 'slot', h('i', 'no-ticket'));
    slot.dataset['column'] = String(column);
    slot.dataset['time'] = time;
    return slot;
  });
  return { root: h('div', `row tickets ${time}`, head, ...slots), slots, scene, printed: new Array<number | null>(PEGS).fill(null) };
}

function isSame(a: Column | null, b: Column | null): boolean {
  return a?.strip === b?.strip && a?.peg === b?.peg;
}

/** What a machine mostly did to a section where its peg was in. What went wrong comes first. */
function statusOf(mark: Mark | null): keyof Mark {
  if (!mark) return 'struck';
  const all = Object.values(mark).reduce((sum, cells) => sum + cells, 0);
  if (mark.busy > all * WORTH_SHOWING) return 'busy';
  for (const status of ['noGrass', 'lifted', 'held', 'spared'] as const) if (mark[status] > all / 2) return status;
  return 'struck';
}

/** A peg shows what became of its section: bitten where the machine could not keep up, hollow where it came to nothing. */
function showMark(peg: HTMLElement, mark: Mark | null): void {
  const status = statusOf(mark);
  const bitten = status === 'busy';
  setClass(peg, 'bitten', bitten);
  setClass(peg, 'hollow', status === 'noGrass' || status === 'lifted');
  // What a feeler holds back is no loss. The hole that every one of its pegs has gets larger with it.
  const held = mark ? mark.held / Object.values(mark).reduce((sum, cells) => sum + cells, 0) : 0;
  const done = bitten ? 1 - mark!.busy / (mark!.busy + mark!.struck + mark!.noGrass) : 1;
  setAttribute(peg, 'style', bitten || held > 0 ? `--done:${Math.round(done * 100)}%;--held:${held.toFixed(2)}` : null);
}

/** The fitting on a machine's row, dashed if it is only thought of, or else an outline where one could go. */
function showPlace(place: HTMLButtonElement, { fitting }: ReadonlyMachine, isFree: boolean, thought: string | null): void {
  const shown = fitting ?? thought;
  show(place, true);
  setClass(place, 'free', isFree && shown === null);
  setClass(place, 'found', fitting === null && thought !== null);
  if (place.dataset['id'] === (shown ?? '')) return;
  place.dataset['id'] = shown ?? '';
  place.replaceChildren(...(shown ? [drawIcon(shown)] : []));
  place.setAttribute('aria-label', shown ? nameOf(shown) : labels.fittings.none);
}

/** Whether it is about this machine, or about the shaft that drives it. */
function isAbout(find: Find | null, { id, strip, run }: ReadonlyMachine): boolean {
  return find !== null && (find.place === id || (find.place === run && strip === MAIN));
}

const gainOf = ({ gain }: Find): string => fill(labels.fittings.would, { n: brief(gain, true) });

/** The muddle has no entry in the manifest, because nobody can say what it is. */
function sceneName(scene: string): string {
  return scene === MUDDLE ? '' : nameOf(scene === BARE ? 'blank-ground' : scene);
}
