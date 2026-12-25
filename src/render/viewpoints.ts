/**
 * Named camera positions for the screenshot script. Each is worked out from the factory as it
 * stands, so that it still shows what it is meant to when the shed grows. Add one for
 * anything that needs looking at again and again.
 */
import { Vector3 } from 'three';
import { WHEEL_RADIUS } from '../models/measures.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { baysOf, findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import { CarriageCamera } from './camera/carriage-camera.ts';
import { FreeCamera } from './camera/free-camera.ts';
import { createPose } from './camera/pose.ts';
import type { CameraPose } from './camera/pose.ts';
import { throughWindow } from './camera/shots.ts';
import { nightAt } from './night.ts';
import type { Works } from './works.ts';

/** Null while there is nothing to see from there yet. */
type Viewpoint = (state: ReadonlyState, works: Works, aspect: number) => CameraPose | null;

export const viewpoints = {
  /** The whole works, as a player sees them after opening the game. */
  shed: (_state, works, aspect) => overview(works, aspect),
  /** What a passenger sees. */
  window: (_state, works) => seat(works),
  /** Four moments of the pull-back through the window. */
  'reveal-1': (_state, works, aspect) => reveal(works, aspect, 0.25),
  'reveal-2': (_state, works, aspect) => reveal(works, aspect, 0.4),
  'reveal-3': (_state, works, aspect) => reveal(works, aspect, 0.55),
  'reveal-4': (_state, works, aspect) => reveal(works, aspect, 0.75),
  /** Along the works from the right-hand end, over the great wheel. */
  wheel: (_state, { bounds: { min, max } }) => {
    const middle = (min.y + max.y) / 2;
    return createPose([max.x + 14, max.y + 5, 26], [max.x - WHEEL_RADIUS.great, middle + 2, 0], 40);
  },
  /** The land on its way home, upside down. */
  underside: (state) => {
    const at = middleBay(state, (bay) => bay.hanging);
    return at && createPose([at.x - 5, Math.max(1.2, at.y - 3.2), 14], [at.x + 3, at.y - 0.8, 0], 45);
  },
  /** The night carriage under its rail, from the cellar. */
  night: (state) => {
    const room = nightAt(state);
    if (!room) return null;
    const { min, max } = room;
    const [x, y] = [(min.x + max.x) / 2, (min.y + max.y) / 2];
    return createPose([x - 5, y - 1, max.z + 13], [x, y + 0.3, max.z], 42);
  },
  /** One machine at work. */
  machine: (state) => {
    const [machine] = state.machines;
    const bay = machine && findBay(state, machine);
    const at = bay ? new Vector3(0, 2, 0).applyMatrix4(bay.matrix) : middleBay(state, () => true);
    return at && createPose([at.x + 7, at.y + 3, 11], [at.x, at.y, 0], 40);
  },
} satisfies Record<string, Viewpoint>;

export type ViewpointName = keyof typeof viewpoints;

function overview(works: Works, aspect: number): CameraPose {
  const camera = new FreeCamera();
  camera.fit(works, aspect);
  camera.update(0);
  return camera.pose;
}

function seat(works: Works): CameraPose {
  const camera = new CarriageCamera();
  camera.update(works, 0);
  return camera.pose;
}

function reveal(works: Works, aspect: number, at: number): CameraPose {
  const pose = createPose();
  throughWindow(works, seat(works), overview(works, aspect), 1, true).frame(pose, at);
  return pose;
}

/** The middle of the longest stretch of bays that qualify, on the main strip. */
function middleBay(state: ReadonlyState, wanted: (bay: Bay) => boolean): Vector3 | null {
  const strip = state.strips[0];
  const bays = strip ? baysOf(strip).filter(wanted) : [];
  const bay = bays[Math.floor(bays.length / 2)];
  return bay ? new Vector3().setFromMatrixPosition(bay.matrix) : null;
}
