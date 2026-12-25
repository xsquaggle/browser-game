import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

/** From an empty dial to a full one, in radians to either side of upright. */
const SWING = 2.2;

/** `amount` is the share of the steam that is used. */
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
  needle(pose, { amount, time, speed }) {
    // Steam is never quite at rest.
    const shiver = speed > 0 ? Math.sin(time * 9.1) * Math.sin(time * 3.7) * 0.012 : 0;
    pose.rotation.z = SWING - amount * SWING * 2 + shiver;
  },
};

export default animation;
