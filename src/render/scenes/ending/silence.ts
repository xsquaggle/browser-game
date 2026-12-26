/**
 * The belt winds down and stands. The first silence of the game belongs to the player. Then the
 * camera goes back through the window once more, to a pane of glass that has been there all along.
 */
import { Vector3 } from 'three';
import type { Object3D } from 'three';
import { TICKS_PER_SECOND } from '../../../sim/index.ts';
import { CarriageCamera } from '../../camera/carriage-camera.ts';
import type { CameraDirector } from '../../camera/director.ts';
import { copyPose, createPose, mixPoses, smooth } from '../../camera/pose.ts';
import { throughWindow } from '../../camera/shots.ts';
import type { Lamp } from '../../../techart/style/light-rig.ts';
import type { Staging } from '../../staging.ts';
import { POOL_OVER_LAND } from '../../shed-light.ts';
import type { Works } from '../../works.ts';
import type { Cue, EndingStatus, Scene, SceneFrame } from '../scenes.ts';
import { frameShots, move, through } from '../shot-list.ts';
import type { Framing, SceneShot } from '../shot-list.ts';
import { ease, share } from './plan.ts';

/** In the order of `endingLines`. */
const LINES = { nearly: 1, listen: 2 } as const;

/** The last stretch: everyone is back in the carriage. */
export class Braking implements Scene {
  readonly cues: readonly Cue[] = [];
  #seated = false;

  time({ state, now }: SceneFrame): number | null {
    return state.arrival === 'braking' || state.arrival === 'letting-go' ? Math.max(0, (now - state.arrivalSince) / TICKS_PER_SECOND) : null;
  }

  draw(_frame: SceneFrame, _t: number, _stage: Object3D, director: CameraDirector): Staging {
    // Once. Whoever would rather see it from the shed may go out again.
    if (!this.#seated) director.enterCarriage();
    this.#seated = true;
    return {};
  }

  ending({ state }: SceneFrame, t: number): EndingStatus {
    return { line: state.arrival === 'braking' && t > 3 && t < 7 ? LINES.nearly : null, card: false, bare: false };
  }

  leave(): void {
    this.#seated = false;
  }
}

/** Seconds after the last clack. */
export const SILENCE = {
  /** Nothing more is earned, and the arm with the cap goes back in. */
  paid: 0.4,
  /** The passenger gets up, and leans to the window to look. */
  leans: 1,
  looks: 6,
  listen: 5,
  back: 8.4,
  /** The camera is there. */
  there: 13,
  glass: 12.2,
  shears: 13.6,
  /** The camera goes along with them. */
  follow: 15,
  /** The shears hang open over the strip, and wait for a hand. */
  ready: 19.2,
} as const;

/** The `amount` of the shears at which their front stands open, they hang open over the strip, they have cut, and they go up again. */
export const SHEARS = { glass: 1.35 / 9, open: 6.65 / 9, cut: 7 / 9, lifts: 7.75 / 9 } as const;

/** How near the passenger comes to the glass, and the height over the land that they look at. */
const AT_THE_WINDOW = { z: 5, y: 1.2 } as const;
const AT_THE_CASE: Framing = { eye: [0, 5.4, 31], target: [0.4, 4.6, 0], fov: 40 };
/** From the front and the left, where the open blades are seen broadside, with the strip and the train beyond them. */
export const OVER_STRIP: Framing = { eye: [-7.3, 5.8, 14], target: [1.6, 2.6, 0], fov: 40 };

export class Silence implements Scene {
  readonly cues: readonly Cue[] = [{ at: SILENCE.glass, name: 'glass' }, { at: SILENCE.shears, name: 'shears' }];
  readonly #seat = new CarriageCamera();
  readonly #pose = createPose();
  #shots: SceneShot[] | null = null;

  time({ state, now }: SceneFrame): number | null {
    return state.arrival === 'arrived' ? Math.max(0, (now - state.arrivalSince) / TICKS_PER_SECOND) : null;
  }

  draw({ works, calm }: SceneFrame, t: number, _stage: Object3D, director: CameraDirector): Staging {
    this.#seat.update(works, 0);
    if (!this.#shots) {
      const origin = new Vector3(works.stage.from, works.stage.y, 0);
      const there = createPose();
      move(origin, AT_THE_CASE)(there, 0, 0);
      const near = copyPose(createPose(), this.#seat.pose);
      near.eye.z = AT_THE_WINDOW.z;
      near.target.y = works.stage.y + AT_THE_WINDOW.y;
      const back = throughWindow(works, near, there, 1, true);
      this.#shots = [
        { from: 0, frame: through(this.#seat), calm: 0 },
        { from: SILENCE.leans, frame: (pose, u) => mixPoses(pose, this.#seat.pose, near, smooth(u)), calm: 1 },
        { from: SILENCE.looks, frame: through({ pose: near }), calm: 0 },
        { from: SILENCE.back, frame: (pose, u) => back.frame(pose, u), calm: 1 },
        { from: SILENCE.there, frame: move(origin, AT_THE_CASE), calm: 0 },
        { from: SILENCE.follow, frame: move(origin, AT_THE_CASE, OVER_STRIP), calm: 1 },
        { from: SILENCE.ready, frame: move(origin, OVER_STRIP), calm: 1 },
      ];
      // Whoever is still out in the shed is taken in with a cut.
      director.play({ seconds: Infinity, frame: (pose) => void copyPose(pose, this.#pose) }, { then: 'hold', firm: true, cut: director.mode !== 'carriage' });
    }
    frameShots(this.#shots, Infinity, this.#pose, t, calm);
    return { amounts: { shears: shearsAt(t) }, working: { till: 1 - share(t, SILENCE.paid, SILENCE.paid + 0.6) }, lamps: [overShears(works, share(t, SILENCE.follow + 1, SILENCE.ready))] };
  }

  ending(_frame: SceneFrame, t: number): EndingStatus {
    return { line: t > SILENCE.listen && t < SILENCE.listen + 3 ? LINES.listen : null, card: false, bare: true };
  }

  leave(_stage: Object3D, director: CameraDirector): void {
    this.#shots = null;
    if (director.mode === 'shot') director.startInShed();
  }
}

/** A lamp on the blades, where they hang open. Laying out light takes time, so it warms up in a few steps. */
export function overShears({ stage: { from, y } }: Works, power: number): Lamp {
  const x = from - 0.9;
  // Around all of the shears, from the strip under them to the eyes of the handles.
  return { x, y: y + 5, z: 0.6, power: Math.round(power * 12) / 12, pool: { x: x - 0.9, y: y + POOL_OVER_LAND, z: 0.6, radius: 3.9 } };
}

/** While they wait, they snap at the air twice, every so many seconds: they want to be used. */
const SNAPS = { every: 5, first: 3, long: 0.36, apart: 0.42, by: 0.27 / 9 } as const;

/** The case opens, and the shears travel until they hang open over the strip. */
export function shearsAt(t: number): number {
  const opened = SHEARS.glass * ease(share(t, SILENCE.glass, SILENCE.shears));
  const at = opened + (SHEARS.open - SHEARS.glass) * share(t, SILENCE.shears, SILENCE.ready);
  const waited = t - SILENCE.ready - SNAPS.first;
  if (waited < 0) return at;
  const now = waited % SNAPS.every;
  const snap = (from: number) => Math.sin(Math.PI * share(now, from, from + SNAPS.long));
  return at + SNAPS.by * Math.max(snap(0), snap(SNAPS.apart));
}
