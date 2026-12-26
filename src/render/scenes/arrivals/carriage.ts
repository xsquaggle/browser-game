/** Another carriage. The crane lets it down onto the roof of the last one, with everybody in it at the windows. */
import { Matrix4, Vector3 } from 'three';
import { CARRIAGE_CRANE } from '../../../models/parts/crane-measures.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import { clearedAt } from '../../../techart/animations/crane-carriages.animation.ts';
import type { CameraPose } from '../../camera/pose.ts';
import { storeysOf } from '../../feelings.ts';
import type { Staging } from '../../staging.ts';
import { CAR_AT, STOREY, ease, mix, share } from '../ending/plan.ts';
import type { Props } from '../props.ts';
import type { Cue, SceneFrame } from '../scenes.ts';
import { Arrival } from './arrival.ts';

/** Seconds after it was bought: it comes into the picture, touches the roof, and the hook is let go. */
const COMES = 0.3;
const LANDS = 2.9;
const LETS_GO = 3.5;
/** Metres over the place of the third carriage. Higher up, the crane has no rope left. */
const ROPE = 9.4;
/** The crane's `amount` is counted from there. */
const MOST = 3;

const matrix = new Matrix4();
const at = new Vector3();

/** As high as the crane goes, over the place of the carriage that is now the last of so many. */
const highest = (storeys: number): number => ROPE + (MOST - storeys) * STOREY;

/** Metres over its place. The springs give, and give back. */
export function hangsAt(t: number, storeys: number): number {
  const since = t - LANDS;
  return since < 0 ? highest(storeys) * (1 - ease(share(t, COMES, LANDS))) : -0.09 * Math.exp(-4 * since) * Math.sin(13 * since);
}

export class CarriageArrival extends Arrival {
  readonly cues: readonly Cue[] = [{ at: COMES, name: 'carriage-down' }, { at: LANDS, name: 'coupled' }, { at: LETS_GO, name: 'unhooked' }];
  protected readonly seconds = 5;

  protected count(state: ReadonlyState): number {
    return storeysOf(state);
  }

  protected look({ state, works: { stage } }: SceneFrame, t: number, pose: CameraPose): void {
    const floor = (storeysOf(state) - 1) * STOREY;
    const u = ease(share(t, 0, this.seconds));
    at.set(stage.from, stage.y, 0);
    pose.eye.set(mix(19, 21, u), mix(0.6, 1.6, u) + floor * 0.6, 27).add(at);
    pose.target.set(32, 2.6 + floor * 0.72, 4).add(at);
    pose.fov = mix(34, 40, (storeysOf(state) - 1) / (MOST - 1));
    pose.shift.x = pose.shift.y = 0;
  }

  protected stage({ state, works: { stage } }: SceneFrame, t: number, props: Props): Staging {
    const storeys = storeysOf(state);
    const up = hangsAt(t, storeys);
    const free = t - LETS_GO;
    const hook = up + clearedAt(free) + highest(storeys) * ease(share(free, 0.3, 2.1));
    const down = (MOST - storeys) * STOREY - hook;
    props.add('crane-carriages', matrix.makeTranslation(stage.from + CAR_AT, stage.y, 0), { amount: down / CARRIAGE_CRANE.down, time: Math.max(0, free) });
    return { newest: { up, landed: t >= LANDS } };
  }
}
