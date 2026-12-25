import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

const animation: Animation = {
  spindle(pose, { travel }) {
    pose.rotation.y = turned(travel, -TURNS.cross);
  },
};

export default animation;
