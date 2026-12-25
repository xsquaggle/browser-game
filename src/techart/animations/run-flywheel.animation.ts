import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

const animation: Animation = {
  wheel(pose, { travel }) {
    pose.rotation.z = turned(travel, TURNS.line);
  },
};

export default animation;
