/**
 * What the picture calls in the game, for hearing the works without one: machines that land, and the
 * bell on the roll. The real ones are in `src/render/world.ts`, `crane.ts` and `bell.ts`.
 */
import { tuning } from '../../content/tuning.ts';
import { MAIN, mainStrip, rollShare } from '../../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../../sim/index.ts';
import type { CueChange } from '../reactions.ts';

/** Seconds from the click until a machine stands: where it drops, on the stage where the crane brings it, and there if it is the first of its kind. */
const LANDS = { drop: 0.16, crane: 0.34, first: 0.7 } as const;
/** Seconds between two rounds of the bell once the roll is nearly empty. */
const AGAIN = 4;

export class PictureCues {
  #rang = -Infinity;

  /** What is due at `now`, in seconds. */
  due(events: readonly SimEvent[], state: ReadonlyState, now: number): [name: string, change?: CueChange][] {
    const cues: [string, CueChange?][] = [];
    for (const event of events) {
      if (event.type !== 'machine-placed' && event.type !== 'machine-moved') continue;
      const { strip, run, kind } = state.machines.find(({ id }) => id === event.machineId)!;
      const byCrane = strip === MAIN && run === 'stage';
      const first = event.type === 'machine-placed' && state.machines.filter((machine) => machine.kind === kind).length === 1;
      if (byCrane) cues.push(['crane']);
      cues.push(['place', { after: byCrane ? (first ? LANDS.first : LANDS.crane) : LANDS.drop }]);
    }
    const main = mainStrip(state);
    const low = events.some(({ type }) => type === 'roll-low');
    const nearlyOver = !main.joined && main.moved > 0 && rollShare(state) <= tuning.belt.rollWarningShares[1];
    if (low || (nearlyOver && now - this.#rang >= AGAIN)) {
      this.#rang = now;
      cues.push([low ? 'warning' : 'alarm']);
    }
    return cues;
  }
}
