/**
 * The Undercroft opens. The camera goes down with the wall, and behind it lies a floor that nobody has used yet.
 * Then the light goes on over one bay after another, along the floor and back under the ceiling. So the player can
 * count what has just been bought, and has seen which way the land will go.
 */
import { Vector3 } from 'three';
import { MAIN, mainStrip } from '../../../sim/index.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import { baysOf } from '../../bays.ts';
import type { CameraPose } from '../../camera/pose.ts';
import { lampOver } from '../../shed-light.ts';
import type { Staging } from '../../staging.ts';
import { ease, mix, share } from '../ending/plan.ts';
import type { Cue, SceneFrame } from '../scenes.ts';
import { Arrival } from './arrival.ts';

/** Seconds in which the wall goes down, as in fixtures.ts, and when the first bay is lit. */
const OPENS = 6;
const LIT = 4.6;
/** From one bay to the next, and how long all of them are lit in the end. */
const APART = 0.1;
const DIMS = 9.3;
const DIMMED = 10.3;
/** From when to when it goes back, until both runs and the whole wheel are in the picture. */
const WIDENS = [6.8, 8.1] as const;
/** Metres. The light of each stops short of the next, so that they can be counted. */
const SPOT = 1.7;
const RUNS: readonly string[] = ['floor', 'ceiling'];
const BAYS = 20;

const at = new Vector3();

/** How bright the light over a bay is. It opens in a few steps, because all light is laid out anew at each. */
export function litAt(bay: number, t: number): number {
  const on = share(t, LIT + bay * APART, LIT + bay * APART + 0.2);
  const off = share(t, DIMS, DIMMED);
  return Math.round(4 * on) / 4 * (1 - Math.round(8 * off) / 8);
}

export class UndercroftArrival extends Arrival {
  readonly cues: readonly Cue[] = Array.from({ length: BAYS }, (_, bay) => ({ at: LIT + bay * APART, name: 'bay-light' }));
  protected readonly seconds = DIMMED;
  protected override readonly stays = 9.2;

  protected count(state: ReadonlyState): number {
    return mainStrip(state).path.pieces.some(({ id }) => id === 'floor') ? 1 : 0;
  }

  protected look({ works: { stage } }: SceneFrame, t: number, pose: CameraPose): void {
    // From just below its edge, nobody sees how the yard goes down through the floor behind it.
    const down = ease(share(t, 0.4, 3.4));
    const up = ease(share(t, 3.6, 5.8));
    const along = ease(share(t, 2.5, 6.8));
    const wide = ease(share(t, ...WIDENS));
    at.set(stage.from, stage.y, 0);
    pose.eye.set(mix(mix(2, 11, along), 15, wide), mix(mix(mix(1, -15.6, down), -9.5, up), -9, wide), mix(mix(40, 33, along), 54, wide)).add(at);
    // While the bays light up, the evening behind the stage stays out of the picture.
    pose.target.set(mix(mix(5, 14, along), 18, wide), mix(mix(mix(-6, -13.2, down), -16, up), -8.5, wide), 0).add(at);
    pose.fov = 38;
    pose.shift.x = pose.shift.y = 0;
  }

  protected stage({ state }: SceneFrame, t: number): Staging {
    const bays = baysOf(state.strips.find(({ id }) => id === MAIN)!).filter(({ run }) => RUNS.includes(run)).sort((a, b) => a.place - b.place);
    return {
      amounts: { 'undercroft-wall': share(t, 0, OPENS) },
      lamps: bays.map((bay, i) => lampOver(bay, litAt(i, t), SPOT)).filter(({ power }) => power > 0),
    };
  }
}
