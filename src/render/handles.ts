/**
 * What the player can take hold of with the hand itself, not with a tool: the crank, and the regulator that it becomes.
 * A scene may have a handle as well, as the shears do.
 */
import { Box3, Plane, Vector3 } from 'three';
import type { Ray } from 'three';
import { REGULATOR } from '../models/parts/train-parts.ts';
import { speedLimits } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { LEVER } from '../techart/animations/train/regulator.animation.ts';
import type { BuildLink } from './builder.ts';
import type { CameraMode } from './camera/director.ts';
import { regulatorAt } from './fixtures.ts';
import type { Works } from './works.ts';

export interface Handle {
  /** Where the camera has to be for a hand to reach it. In a `shot`, it belongs to a scene. */
  from: CameraMode;
  /** Whether the space bar works it too. */
  onSpace: boolean;
  /** Whether one click does it all, so that the pointer offers a click and not a grip. */
  once?: boolean;
  /** Where it can be taken hold of. Null while there is nothing to take hold of. */
  reach(state: ReadonlyState, works: Works): Box3 | null;
  /** Called as it is taken hold of, and on every frame while it is held. `ray` is what the hand points along, or null for the space bar. */
  hold(state: ReadonlyState, works: Works, ray: Ray | null): void;
  /** Where the hand is while it is held, for whoever sits beside it and looks. */
  grip?(state: ReadonlyState, works: Works): { x: number; z: number };
}

/** Cells that are left of a pull when the next one follows, so that the belt does not stand still in between. */
const PULL_AGAIN = 0.5;

const box = new Box3();
const face = new Plane();
const towards = new Vector3(0, 0, 1);
const hand = new Vector3();

/** Turns the belt for as long as it is held, and for a moment longer. */
export function crank(link: BuildLink): Handle {
  return {
    from: 'carriage',
    onSpace: true,
    reach: (state, works) => (state.locomotive ? null : around(works, false)),
    hold: (state) => turnOn(state, link),
  };
}

/** Keeps the crank going round. */
export function turnOn(state: ReadonlyState, link: BuildLink): void {
  if (!state.locomotive && state.cranked < PULL_AGAIN) link.dispatch({ type: 'crank' });
}

/** Sets the speed. The lever follows the hand from notch to notch, and `clicks` is called at each. */
export function regulator(link: BuildLink, clicks: () => void): Handle {
  return {
    from: 'carriage',
    onSpace: false,
    reach: (state, works) => (state.locomotive && state.arrival === 'running' ? around(works, true) : null),
    hold(state, works, ray) {
      const { x, y, z, size } = regulatorAt(works, 1);
      if (!ray?.intersectPlane(face.setFromNormalAndCoplanarPoint(towards, hand.set(x, y, z + 0.12 * size)), hand)) return;
      const lean = Math.atan2(x - hand.x, Math.max(0.02, hand.y - y));
      const open = (LEVER.shut - lean) / (LEVER.shut - LEVER.open);
      const { slowest, fastest } = speedLimits(state);
      const sectionsPerMinute = Math.max(slowest, Math.min(fastest, Math.round(open * fastest)));
      if (sectionsPerMinute !== Math.round(state.regulator) && link.dispatch({ type: 'set-speed', sectionsPerMinute }).ok) clicks();
    },
    grip(state, works) {
      const { x, z, size } = regulatorAt(works, 1);
      const lean = LEVER.shut + (LEVER.open - LEVER.shut) * Math.min(1, state.regulator / speedLimits(state).fastest);
      return { x: x - Math.sin(lean) * REGULATOR.arm * size, z };
    },
  };
}

/** Everything of it that a hand may land on, with a little to spare. */
function around(works: Works, parked: boolean): Box3 {
  const { x, y, z, size } = regulatorAt(works, parked ? 1 : 0);
  const reach = (REGULATOR.arm + 0.16) * size;
  box.min.set(x - reach, y - REGULATOR.ledge * size, z - 0.15);
  box.max.set(x + reach, y + reach, z + 0.35 * size);
  return box;
}
