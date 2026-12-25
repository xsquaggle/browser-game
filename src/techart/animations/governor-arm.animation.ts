import type { Animation } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

/** From the spindle to the hinge, and how far the arm leans at rest and at full speed. */
const HINGE = 0.2;
const REST = 0.16;
const FULL = 1.22;

const animation: Animation = {
  arm(pose, { travel, amount, phase }) {
    const around = turned(travel, TURNS.cross) + phase * Math.PI * 2;
    pose.position.set(Math.cos(around) * HINGE, 0, -Math.sin(around) * HINGE);
    pose.rotation.set(0, around, REST + (FULL - REST) * amount);
  },
};

export default animation;
