import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

/** `travel` is what the shaft has turned, in cells of a slow one. */
const animation: Animation = {
  gear(pose, { travel }) {
    pose.rotation.z = turned(travel, TURNS.line);
  },
};

export default animation;
