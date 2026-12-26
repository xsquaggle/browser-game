/**
 * The first minute, as far as the picture leads through it: the camera draws back by itself, and the crane holds out
 * one machine at a time. What the conductor writes about it is in lessons/.
 */
import { MAIN, bayPlace, machinePrice, mainStrip } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import type { InterfaceLink } from './index.ts';

/** Seconds that the land slides past before the camera shows where it comes from. */
const LOOK_FOR = 3;
/** The order in which the crane brings them. Each one goes behind the one before. */
const BROUGHT = ['crimper', 'flocker'];
/** Seconds until a machine is held out again to somebody who put it away. */
const AGAIN_AFTER = 4;

export class Opening {
  readonly #view: InterfaceLink['view'];
  #moving: number | null = null;
  #idle = AGAIN_AFTER;
  #marked = -1;

  constructor(view: InterfaceLink['view']) {
    this.#view = view;
  }

  /** The bay on the stage that is lit for the machine on the crane, or null. */
  get bay(): number | null {
    return this.#marked < 0 ? null : this.#marked;
  }

  update(state: ReadonlyState, events: readonly SimEvent[], seconds: number): void {
    const { builder, director } = this.#view;
    if (events.some(({ type }) => type === 'first-movement')) this.#moving = 0;
    if (this.#moving !== null) {
      this.#moving += seconds;
      if (this.#moving >= LOOK_FOR) {
        this.#moving = null;
        director.leaveCarriage({ reveal: true });
      }
    }

    const kind = state.locomotive ? undefined : BROUGHT.find((id) => !state.machines.some((machine) => machine.kind === id));
    const ready = kind !== undefined && director.mode === 'shed' && state.unlocked.includes(kind) && machinePrice(state, kind) <= state.money;
    this.#mark(ready ? nextBay(state) : -1);
    if (!ready) return;
    if (builder.status.tool !== 'hand') this.#idle = 0;
    else if ((this.#idle += seconds) >= AGAIN_AFTER) {
      this.#idle = 0;
      builder.choose(kind);
    }
  }

  #mark(bay: number): void {
    if (bay === this.#marked) return;
    this.#marked = bay;
    this.#view.markBay(bay < 0 ? null : { strip: MAIN, run: 'stage', bay });
    // The next machine is held out at once.
    if (bay >= 0) this.#idle = AGAIN_AFTER;
  }
}

/** The first bay of the stage after everything that stands there, or else the first free one. */
function nextBay(state: ReadonlyState): number {
  const taken = new Set(state.machines.filter(({ strip, run }) => strip === MAIN && run === 'stage').map(({ bay }) => bay));
  const behind = Math.max(-1, ...taken) + 1;
  if (bayPlace(mainStrip(state).path, 'stage', behind) !== null) return behind;
  for (let bay = 0; bay < behind; bay++) if (!taken.has(bay)) return bay;
  return -1;
}
