import { Box3, Ray, Vector3 } from 'three';
import { manifest } from '../content/manifest.ts';
import { MACHINE_SPACE } from '../models/measures.ts';
import type { Command, CommandResult, DeepReadonly, Machine, ReadonlyState } from '../sim/index.ts';
import { baysOf, bayUnder, findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import { pegUnder } from './peg-drums.ts';

/** What the player's tools may do to the game. */
export interface BuildLink {
  dispatch(command: Command): CommandResult;
  /** The answer that dispatch() would give, without doing it. */
  check(command: Command): CommandResult;
}

/** What the player is doing with machines right now. The interface shows it. */
export interface BuildStatus {
  tool: 'hand' | 'place' | 'move';
  /** The kind being placed or moved. */
  kind: string | null;
  /** The machine under the pointer, and the one last clicked. */
  hovered: number | null;
  selected: number | null;
  /** The bay a machine would go to, with the rules' answer. */
  spot: { strip: string; run: string; bay: number; fits: boolean; reason: string | null } | null;
}

/** What the renderer draws for the tool in hand. */
export interface Preview {
  kind: string;
  bay: Bay;
  fits: boolean;
}

const local = new Ray();
const point = new Vector3();
const body = new Box3(
  new Vector3(-MACHINE_SPACE.x * 0.9, 0, -MACHINE_SPACE.z),
  new Vector3(MACHINE_SPACE.x * 0.9, MACHINE_SPACE.top, MACHINE_SPACE.z),
);

/** Choosing, placing, moving and removing machines. Everything it does is a command. */
export class Builder {
  readonly #link: BuildLink;
  #tool: { type: 'hand' } | { type: 'place'; kind: string } | { type: 'move'; machine: number; kind: string } = { type: 'hand' };
  #bay: Bay | null = null;
  #verdict: CommandResult = { ok: true };
  #hovered: number | null = null;
  #selected: number | null = null;
  #peg: { machine: number; peg: number } | null = null;

  constructor(link: BuildLink) {
    this.#link = link;
  }

  get status(): BuildStatus {
    const tool = this.#tool;
    const bay = tool.type === 'hand' ? null : this.#bay;
    return {
      tool: tool.type,
      kind: tool.type === 'hand' ? null : tool.kind,
      hovered: this.#hovered,
      selected: this.#selected,
      spot: bay && {
        strip: bay.strip,
        run: bay.run,
        bay: bay.bay,
        fits: this.#verdict.ok,
        reason: this.#verdict.ok ? null : this.#verdict.reason,
      },
    };
  }

  get preview(): Preview | null {
    if (this.#tool.type === 'hand' || !this.#bay) return null;
    return { kind: this.#tool.kind, bay: this.#bay, fits: this.#verdict.ok };
  }

  /** Whether the machine in hand could go to a bay. */
  wouldFit(bay: Bay): boolean {
    const command = this.#command(bay);
    return command !== null && this.#link.check(command).ok;
  }

  /** The peg under the pointer. A click turns it. */
  get peg(): { machine: number; peg: number } | null {
    return this.#peg;
  }

  /** Kinds of machine in the order of the number keys. */
  static kinds(): string[] {
    const kinds = manifest.filter((entry) => entry.kind === 'machine').map((entry) => entry.id);
    // PLACEHOLDER: something to place while the manifest is empty.
    return kinds.length > 0 ? kinds : ['test-machine'];
  }

  /** Takes a kind of machine in hand. The same kind again puts it away. */
  choose(kind: string): void {
    if (this.#tool.type === 'place' && this.#tool.kind === kind) this.cancel();
    else this.#take({ type: 'place', kind });
  }

  /** Picks up a machine that stands somewhere. It keeps working until it is put down. */
  pickUp(state: ReadonlyState, machineId: number): void {
    const machine = state.machines.find((m) => m.id === machineId);
    if (machine) this.#take({ type: 'move', machine: machine.id, kind: machine.kind });
  }

  /** Puts the tool away, or lets go of the selection if there is none. */
  cancel(): void {
    if (this.#tool.type === 'hand') this.#selected = null;
    this.#tool = { type: 'hand' };
  }

  select(machineId: number | null): void {
    this.#selected = machineId;
  }

  /** Removes the machine under the pointer, or else the selected one. */
  remove(): CommandResult {
    const machineId = this.#hovered ?? this.#selected;
    if (machineId === null) return { ok: false, reason: 'no machine is selected' };
    this.#tool = { type: 'hand' };
    return this.#link.dispatch({ type: 'remove', machineId });
  }

  /** Call once per frame with where the pointer aims, or null while it is off the works. */
  point(state: ReadonlyState, ray: Ray | null): void {
    const { machines } = state;
    if (!machines.some((m) => m.id === this.#selected)) this.#selected = null;
    const tool = this.#tool;
    if (tool.type === 'move' && !machines.some((m) => m.id === tool.machine)) this.#tool = { type: 'hand' };

    this.#hovered = null;
    this.#peg = null;
    if (this.#tool.type === 'hand') {
      this.#bay = null;
      if (!ray) return;
      this.#peg = pegUnder(state, ray);
      this.#hovered = this.#peg?.machine ?? machineUnder(state, ray);
    } else {
      // The preview stays at the last bay while the pointer is between bays.
      const bay = ray && bayUnder(state, ray);
      if (bay) this.#bay = bay;
      if (this.#bay) this.#verdict = this.#link.check(this.#command(this.#bay)!);
    }
  }

  /**
   * Steps the machine in hand on to the next bay that would take it: `right` along the run, `up`
   * to the nearest one of the next run, 1 or -1 each. Returns that bay, or null if there is none.
   */
  step(state: ReadonlyState, right: number, up: number): Bay | null {
    if (this.#tool.type === 'hand') return null;
    const free = state.strips.flatMap((strip) => baysOf(strip)).filter((bay) => this.wouldFit(bay));
    const from = this.#bay;
    const x = (bay: Bay) => bay.matrix.elements[12]!;
    // Orders the runs from the bottom up, and at one height from the back to the front.
    const level = (bay: Bay) => Math.round(bay.matrix.elements[13]! * 10) * 1000 + bay.matrix.elements[14]!;
    const least = (bays: Bay[], score: (bay: Bay) => number) =>
      bays.reduce<Bay | null>((best, bay) => (best && score(best) <= score(bay) ? best : bay), null);

    let next: Bay | null;
    if (!from) {
      // The first press shows where the machine could go at all.
      next = least(free, (bay) => x(bay) - level(bay));
    } else if (right !== 0) {
      next = least(free.filter((bay) => level(bay) === level(from) && (x(bay) - x(from)) * right > 0), (bay) => x(bay) * right);
    } else {
      const beyond = free.filter((bay) => (level(bay) - level(from)) * up > 0);
      const nearest = least(beyond, (bay) => level(bay) * up);
      next = least(beyond.filter((bay) => nearest && level(bay) === level(nearest)), (bay) => Math.abs(x(bay) - x(from)));
    }
    if (next) this.#bay = next;
    return next;
  }

  /** A click. `again` keeps the tool in hand to place another. Null if there was nothing to do. */
  click(state: ReadonlyState, again: boolean): CommandResult | null {
    const command = this.#bay && this.#command(this.#bay);
    if (command) {
      const result = this.#link.dispatch(command);
      if (result.ok && !(again && this.#tool.type === 'place')) this.#tool = { type: 'hand' };
      return result;
    }
    if (this.#peg) {
      const { machine, peg } = this.#peg;
      const pegs = state.machines.find((m) => m.id === machine)?.pegs;
      this.#selected = machine;
      if (!pegs) return null;
      return this.#link.dispatch({ type: 'set-pegs', machineId: machine, pegs: pegs.map((on, i) => (i === peg ? !on : on)) });
    }
    this.#selected = this.#hovered;
    return null;
  }

  #command({ strip, run, bay }: Bay): Command | null {
    const tool = this.#tool;
    if (tool.type === 'place') return { type: 'place', kind: tool.kind, strip, run, bay };
    if (tool.type === 'move') return { type: 'move', machineId: tool.machine, strip, run, bay };
    return null;
  }

  #take(tool: { type: 'place'; kind: string } | { type: 'move'; machine: number; kind: string }): void {
    this.#tool = tool;
    this.#bay = null;
    this.#selected = null;
  }
}

/** The nearest machine that a ray hits. */
function machineUnder(state: ReadonlyState, ray: Ray): number | null {
  let best: DeepReadonly<Machine> | null = null;
  let least = Infinity;
  for (const machine of state.machines) {
    const bay = findBay(state, machine);
    if (!bay) continue;
    local.copy(ray).applyMatrix4(bay.inverse);
    const distance = local.intersectBox(body, point)?.distanceTo(local.origin) ?? Infinity;
    if (distance < least) {
      least = distance;
      best = machine;
    }
  }
  return best?.id ?? null;
}
