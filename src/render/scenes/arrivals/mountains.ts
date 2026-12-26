/**
 * The second-hand mountains. All of it comes down on ropes behind the train, like scenery in a theatre: legs, wheels,
 * and at last the land on top, which stops where a horizon belongs. A player in the carriage sees it from there.
 */
import { Matrix4, Vector3 } from 'three';
import { MOUNTAIN_WIDTH } from '../../../models/measures.ts';
import { LEVEL, MOUNTAINS_Z, RUN } from '../../../models/parts/shed-measures.ts';
import { LENGTH } from '../../../techart/animations/mountain-rope.animation.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import type { CameraPose } from '../../camera/pose.ts';
import { pointsOf } from '../../route.ts';
import type { Route } from '../../route.ts';
import type { Staging } from '../../staging.ts';
import { ease, mix, share } from '../ending/plan.ts';
import type { Props } from '../props.ts';
import type { Cue, SceneFrame } from '../scenes.ts';
import { Arrival } from './arrival.ts';

/** Seconds after they were bought: they come into the picture, stand, and the ropes go up. */
const COMES = 0.2;
const STANDS = 4.3;
const LETS_GO = 4.8;
const GONE = 6.2;

/** Metres from which they are let down, out of sight. */
const HOISTED = 44;
/** The corners of their frame, on top of the girders under the land, counted from the house. */
const EYE = LEVEL.stage - 0.3;
const CORNERS = [1.2, RUN - 1.2].flatMap((x) => [-1, 1].map((side) => ({ x, z: MOUNTAINS_Z + side * (MOUNTAIN_WIDTH / 2 + 0.35) })));

const matrix = new Matrix4();
const at = new Vector3();

/** Metres over their place. Fast, then careful, and at the end they sink into their springs. */
export function hangAt(t: number): number {
  const since = t - STANDS;
  return since < 0 ? HOISTED * (1 - share(t, COMES, STANDS)) ** 1.8 : -0.07 * Math.exp(-5 * since) * Math.sin(15 * since);
}

export class MountainsArrival extends Arrival {
  readonly cues: readonly Cue[] = [{ at: COMES, name: 'mountains-down' }, { at: STANDS, name: 'mountains-stand' }];
  protected readonly seconds = GONE;
  protected override readonly stays = 5.7;
  protected override readonly fromTheSeat = true;
  #route: Route | null = null;
  #up = 0;

  protected count(state: ReadonlyState): number {
    return state.strips.length;
  }

  protected look({ works: { stage } }: SceneFrame, t: number, pose: CameraPose): void {
    // All of it at once, from the cellar to the sky, or nobody sees how large it is.
    const u = ease(share(t, 1.5, 5.7));
    at.set(stage.from, stage.y, 0);
    pose.eye.set(mix(17, 20, u), mix(1, 3, u), mix(62, 55, u)).add(at);
    pose.target.set(mix(18.5, 20.5, u), mix(-3.2, -1.5, u), -4).add(at);
    pose.fov = 40;
    pose.shift.x = pose.shift.y = 0;
  }

  protected stage({ state, works: { stage } }: SceneFrame, t: number, props: Props): Staging {
    const up = hangAt(t);
    const lift = HOISTED * share(t, LETS_GO, GONE) ** 2;
    for (const { x, z } of CORNERS) {
      props.add('mountain-rope', matrix.makeTranslation(stage.from + x, stage.y + EYE + up + lift, z), { amount: 1 - (up + lift) / LENGTH });
    }
    const path = state.strips.at(-1)!.path;
    if (!this.#route || this.#up !== up) {
      this.#up = up;
      this.#route = { points: pointsOf(path).map((point) => ({ ...point, y: point.y + up })), start: 0, shift: 0, closed: true };
    }
    return { mountains: { up, landed: t >= STANDS }, ...(up !== 0 && { routes: [null, this.#route] }) };
  }
}
