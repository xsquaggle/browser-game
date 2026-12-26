/**
 * The night carriage. The crane lets it down in front of the works, standing on its wheels like any other carriage. In
 * the cellar it is turned over like the hand of a clock, and the passengers go on reading. Then it goes in under its
 * rail, and up, until the wheels stand on it from below.
 */
import { Matrix4, Vector3 } from 'three';
import { TURNING_CRANE } from '../../../models/parts/crane-measures.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import type { CameraPose } from '../../camera/pose.ts';
import { NIGHT, nightBay } from '../../night.ts';
import type { Staging } from '../../staging.ts';
import { ease, mix, share } from '../ending/plan.ts';
import type { Props } from '../props.ts';
import type { Cue, SceneFrame } from '../scenes.ts';
import { Arrival } from './arrival.ts';

/** Seconds after it was bought. */
export const BEATS = {
  comes: 0.4, down: 2.2, turns: 2.65, turned: 4.15, lower: 3.55, lowered: 4.45, in: 4.15, under: 4.85, meets: 5.2, letsGo: 5.4, back: 5.65, lifts: 5.85, gone: 6.9,
} as const;

/** The middle of the carriage as it hangs in the game, over the strip behind it. */
const MIDDLE = (NIGHT.rail + NIGHT.roof) / 2;
/** Metres from there: where it is turned, and where it waits under the rail. */
const TURNS = 2.9;
const UNDER = -0.55;
/** So far in front of everything that hangs or stands in the cellar, and how far the arm goes back when it lets go. */
const BEFORE = 4.2;
const AWAY = 1.4;

const matrix = new Matrix4();
const at = new Vector3();

/** Half turns, from standing on its wheels to hanging. It goes a little too far, and comes back. */
export function turnedAt(t: number): number {
  const since = t - BEATS.turned;
  const turn = ease(share(t, BEATS.turns, BEATS.turned));
  return since < 0 ? turn : 1 + 0.02 * Math.exp(-5 * since) * Math.sin(14 * since);
}

/** Metres from its place, up and to the front. It comes from so many metres `above`. */
export function awayAt(t: number, above: number): { y: number; z: number } {
  // Fast, and then careful. The camera is there before it.
  const fall = (1 - share(t, BEATS.comes, BEATS.down)) ** 2.4;
  const lowered = ease(share(t, BEATS.lower, BEATS.lowered));
  const up = share(t, BEATS.under, BEATS.meets) ** 2;
  return {
    y: mix(mix(TURNS + (above - TURNS) * fall, UNDER, lowered), 0, up),
    z: BEFORE * (1 - ease(share(t, BEATS.in, BEATS.under))),
  };
}

export class NightArrival extends Arrival {
  readonly cues: readonly Cue[] = [{ at: BEATS.comes, name: 'crane' }, { at: BEATS.turns, name: 'gear-in' }, { at: BEATS.meets, name: 'coupled' }, { at: BEATS.letsGo, name: 'gear-out' }];
  protected readonly seconds = 7;
  protected override readonly stays = 6.9;
  #bay: number | null = null;

  /** Whoever rolls the carriage away has seen enough: then it hangs, and the crane is gone. */
  override time(frame: SceneFrame): number | null {
    const t = super.time(frame);
    this.#bay = t === null ? null : (this.#bay ?? frame.state.night);
    return this.#bay === frame.state.night ? t : null;
  }

  protected count(state: ReadonlyState): number {
    return state.night === null ? 0 : 1;
  }

  protected look({ state }: SceneFrame, t: number, pose: CameraPose): void {
    const u = ease(share(t, 0, 6));
    placeOf(state, at);
    // High enough for the hook while it turns, or a red post comes from nowhere.
    const high = 1 - ease(share(t, BEATS.lower, BEATS.meets));
    pose.eye.set(mix(-6.5, -4, u), mix(2.2, 5, high), mix(39, 34, u) - NIGHT.z).add(at);
    pose.target.set(mix(-1.5, -0.8, u), mix(1.6, 3.9, high), 0).add(at);
    pose.fov = 30;
    pose.shift.x = pose.shift.y = 0;
  }

  protected stage({ state, works: { stage } }: SceneFrame, t: number, props: Props): Staging {
    placeOf(state, at);
    const above = stage.y + TURNING_CRANE.top - at.y;
    const { y, z } = awayAt(t, above);
    const turned = turnedAt(t);
    const back = AWAY * ease(share(t, BEATS.back, BEATS.lifts + 0.1));
    const lift = 30 * share(t, BEATS.lifts, BEATS.gone) ** 2;
    props.add('crane-night', matrix.makeTranslation(at.x, stage.y, at.z + z + back), {
      amount: (above - y - lift) / TURNING_CRANE.down,
      working: turned,
      time: Math.max(0, t - BEATS.letsGo),
    });
    return { night: { x: 0, y, z, turned, hung: t >= BEATS.meets } };
  }
}

/** Where its middle is once it hangs. */
function placeOf(state: ReadonlyState, into: Vector3): Vector3 {
  const bay = state.night === null ? null : nightBay(state, state.night);
  if (!bay) return into;
  const { elements } = bay.matrix;
  return into.set(elements[12]!, elements[13]! + MIDDLE, NIGHT.z);
}
