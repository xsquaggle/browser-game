/**
 * The timetable in the bottom left corner. Its last row holds the tickets, one for each of the
 * last eight sections that passed the window. Once there are peg drums, every machine is a
 * row above it, in the order in which the strip calls at them, and a peg says that a section
 * stops there. So a poor ticket is explained by looking up its column.
 */
import { BARE, MAIN, MUDDLE, PEGS, bayPlace, mainStrip, pegAt } from '../sim/index.ts';
import type { Command, CommandResult, DeepReadonly, Machine, ReadonlyState } from '../sim/index.ts';
import { h, replay, setAttribute, setClass, setText, show } from './dom.ts';
import { fill, labels } from '../words/index.ts';
import { fine } from './figures.ts';
import { drawIcon, drawShapes } from './icon.ts';
import { carriageWindow } from './icons/scene.ts';
import { signOf } from './icons/signs.ts';
import { reasonFor } from './journal.ts';
import type { Cause, Journal, Mark } from './journal.ts';
import { bayName, nameOf } from './names.ts';
import { drawTicket } from './ticket.ts';

/** A loss is named from this share of what could be earned. */
const WORTH_NAMING = 0.06;
/** From this share of cells on, something a machine did not do is worth showing on its peg. */
const WORTH_SHOWING = 0.1;

export interface TimetableLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  select(machineId: number): void;
  /** Lights up the sections of land that a peg belongs to, or none. */
  markPeg(peg: number | null): void;
}

type ReadonlyMachine = DeepReadonly<Machine>;

interface Row {
  kind: string;
  root: HTMLElement;
  where: HTMLElement;
  pegs: HTMLElement[];
}

export class Timetable {
  readonly root: HTMLElement;
  readonly #link: TimetableLink;
  readonly #rows = new Map<number, Row>();
  readonly #grid = h('div', 'rows');
  readonly #slots: HTMLElement[] = [];
  readonly #lead = h('b', 'lead');
  readonly #sentence = h('span', 'sentence');
  readonly #sign = h('i', 'sign');
  readonly #line = h('div', 'line', this.#sign, this.#lead, this.#sentence);
  #signed: Cause | null = null;
  readonly #seen = h('b', 'name');
  /** The machine of the peg under the pointer, and nothing for a ticket. */
  #pointed: { column: number; machine: number | null } | null = null;
  #machines: readonly ReadonlyMachine[] = [];
  #printed: (number | null)[] = new Array<number | null>(PEGS).fill(null);
  /** While the pointer is held down, every peg it crosses is turned to this. */
  #painting: boolean | null = null;
  #column: number | null = null;
  #sceneColumn: number | null = null;
  #order = '';

  constructor(link: TimetableLink) {
    this.#link = link;
    const strip = h('div', 'row tickets', h('span', 'stop', drawShapes(carriageWindow, 'icon'), this.#seen));
    for (let column = 0; column < PEGS; column++) {
      const slot = h('div', 'slot');
      slot.dataset['column'] = String(column);
      this.#slots.push(slot);
      strip.append(slot);
    }
    this.#line.setAttribute('role', 'status');
    this.root = h('section', 'timetable sheet', this.#grid, strip, this.#line);
    this.root.setAttribute('aria-label', labels.pegs.timetable);
    this.root.hidden = true;
    this.#listen();
  }

  /** `chosen` is the machine whose label is open. `lit` is a column pointed at in the scene. */
  update(state: ReadonlyState, journal: Journal, chosen: number | null, lit: number | null): void {
    show(this.root, journal.tickets.some((ticket) => ticket !== null && ticket.scene !== 'bare') || state.locomotive);
    this.#showRows(state, journal, chosen);
    this.#showTickets(journal);
    this.#showLine(state, journal);
    if (lit !== this.#sceneColumn) {
      this.#sceneColumn = lit;
      this.#lightColumn(lit, false);
    }
  }

  #showRows(state: ReadonlyState, journal: Journal, chosen: number | null): void {
    const strip = mainStrip(state);
    const place = (machine: ReadonlyMachine) => bayPlace(strip.path, machine.run, machine.bay) ?? 0;
    this.#machines = state.unlocked.includes('peg-drums')
      ? state.machines.filter((machine) => machine.strip === MAIN).sort((a, b) => place(a) - place(b))
      : [];

    // The kind is part of it, because another game can use the same id for another machine.
    const order = this.#machines.map(({ id, kind }) => `${id} ${kind}`).join();
    if (order !== this.#order) {
      this.#order = order;
      for (const [id, { root, kind }] of this.#rows) {
        if (this.#machines.some((machine) => machine.id === id && machine.kind === kind)) continue;
        root.remove();
        this.#rows.delete(id);
      }
      for (const machine of this.#machines) {
        let row = this.#rows.get(machine.id);
        if (!row) this.#rows.set(machine.id, (row = this.#makeRow(machine)));
        this.#grid.append(row.root);
      }
    }

    for (const machine of this.#machines) {
      const row = this.#rows.get(machine.id)!;
      const now = pegAt(strip, place(machine));
      const marks = journal.marksOf(machine.id);
      setClass(row.root, 'chosen', machine.id === chosen);
      setText(row.where, bayName(machine));
      for (const [column, peg] of row.pegs.entries()) {
        const on = machine.pegs[column]!;
        setAttribute(peg, 'aria-checked', String(on));
        setClass(peg, 'now', column === now);
        showMark(peg, on ? (marks[column] ?? null) : null);
      }
    }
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
    return { kind: machine.kind, root: h('div', 'row', stop, ...pegs), where, pegs };
  }

  #showTickets(journal: Journal): void {
    for (const [column, ticket] of journal.tickets.entries()) {
      const slot = this.#slots[column]!;
      setClass(slot, 'latest', column === journal.latest);
      if (this.#printed[column] === (ticket?.serial ?? null)) continue;
      const first = this.#printed[column] === null;
      this.#printed[column] = ticket?.serial ?? null;
      slot.replaceChildren(...(ticket ? [drawTicket(ticket)] : []));
      if (ticket && !first) replay(slot, 'fresh');
      if (ticket?.because === 'first') this.#link.playCue('stamp');
    }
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
    const ticket = journal.tickets[this.#pointed?.column ?? journal.latest];
    setText(this.#seen, ticket ? sceneName(ticket.scene) : '');
  }

  #lineFor(state: ReadonlyState, journal: Journal): { lead: string; sentence: string; loss?: Cause } {
    if (this.#pointed) {
      const { column, machine: id } = this.#pointed;
      const machine = this.#machines.find((each) => each.id === id);
      if (machine) {
        const on = machine.pegs[column]!;
        const words = labels.pegs[machine.kind as 'crimper'];
        const mark = journal.marksOf(machine.id)[column] ?? null;
        return { lead: on ? words.peg : words.gap, sentence: labels.machineStatus[on ? statusOf(mark) : 'off'] };
      }
      const ticket = journal.tickets[column];
      if (id === null && ticket) return { lead: '', sentence: labels.ticketReasons[reasonFor(ticket)] };
    }
    const losses = journal.losses(state);
    const [worst] = losses;
    const could = losses.reduce((sum, { perMinute }) => sum + perMinute, journal.rate(state));
    if (!worst || worst.perMinute < could * WORTH_NAMING) return { lead: '', sentence: journal.latest < 0 ? '' : labels.losses.none };
    return { lead: '', sentence: fill(labels.losses[worst.cause], { n: fine(worst.perMinute) }), loss: worst.cause };
  }

  #listen(): void {
    const pegOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('.peg') : null);
    const columnOf = (target: EventTarget | null) => {
      const column = target instanceof Element ? target.closest<HTMLElement>('[data-column]')?.dataset['column'] : undefined;
      return column === undefined ? null : Number(column);
    };
    const point = (target: EventTarget | null) => {
      const column = columnOf(target);
      const machine = pegOf(target)?.dataset['machine'];
      this.#pointed = column === null ? null : { column, machine: machine === undefined ? null : Number(machine) };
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
  #lightColumn(column: number | null, tell: boolean): void {
    if (column === this.#column) return;
    this.#column = column;
    setAttribute(this.root, 'data-lit', column === null ? null : String(column));
    if (tell) this.#link.markPeg(column);
  }
}

/** What a machine mostly did to a section where its peg was in. What went wrong comes first. */
function statusOf(mark: Mark | null): keyof Mark {
  if (!mark) return 'struck';
  const all = Object.values(mark).reduce((sum, cells) => sum + cells, 0);
  if (mark.busy > all * WORTH_SHOWING) return 'busy';
  for (const status of ['noGrass', 'lifted', 'spared'] as const) if (mark[status] > all / 2) return status;
  return 'struck';
}

/** A peg shows what became of its section: bitten where the machine could not keep up, hollow where it came to nothing. */
function showMark(peg: HTMLElement, mark: Mark | null): void {
  const status = statusOf(mark);
  const bitten = status === 'busy';
  setClass(peg, 'bitten', bitten);
  setClass(peg, 'hollow', status === 'noGrass' || status === 'lifted');
  const done = bitten ? 1 - mark!.busy / (mark!.busy + mark!.struck + mark!.noGrass) : 1;
  setAttribute(peg, 'style', bitten ? `--done:${Math.round(done * 100)}%` : null);
}

/** The muddle has no entry in the manifest, because nobody can say what it is. */
function sceneName(scene: string): string {
  return scene === MUDDLE ? '' : nameOf(scene === BARE ? 'blank-ground' : scene);
}
