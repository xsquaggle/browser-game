import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

/** From the ring for slow to the ring for fast. */
const SLIDES = 0.3;

/** `travel` is the strip's, `charge` what the line shaft has turned, in cells of a slow one, and `amount` 1 on the fast ring. */
const animation: Animation = {
  drum(pose, { travel }) {
    pose.rotation.z = turned(travel, TURNS.drum);
  },
  slider(pose, { charge, amount }) {
    pose.rotation.x = turned(charge, TURNS.line);
    pose.position.x = SLIDES * amount;
  },
};

export default animation;
