import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

/** `travel` is what a wheel with as many teeth as this one would have turned for the strip. */
const animation: Animation = {
  gear(pose, { travel }) {
    pose.rotation.z = turned(travel, -TURNS.cross);
  },
};

export default animation;
