import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

const animation: Animation = {
  lay(pose, { travel }) {
    pose.rotation.x = turned(travel, TURNS.lay);
  },
  cross(pose, { travel }) {
    pose.rotation.z = turned(travel, TURNS.cross);
  },
  second(pose, { travel }) {
    pose.rotation.z = turned(travel, TURNS.second);
  },
  pinion(pose, { travel }) {
    pose.rotation.z = turned(travel, TURNS.pinion);
  },
};

export default animation;
