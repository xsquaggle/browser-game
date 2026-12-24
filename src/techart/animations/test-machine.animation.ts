/** NEUTRAL TEST ANIMATION. Delete along with the test machine. */
import type { Animation } from '../animation.ts';

const animation: Animation = {
  rotor(pose, { time, phase, activity }) {
    pose.rotation.y = (time * 0.5 + phase) * Math.PI * 2 * activity;
  },
};

export default animation;
