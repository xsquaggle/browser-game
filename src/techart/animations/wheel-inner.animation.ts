/** Turns with the strip and never slips on it. Against the clock, because land goes up in it. */
import { rolled } from '../animation.ts';
import type { Animation } from '../animation.ts';

/** From the axle to the strip, as in WHEEL_RADIUS of src/models/measures.ts. */
const RADIUS = 16 / Math.PI;

const animation: Animation = {
  wheel(pose, { travel }) {
    pose.rotation.z = -rolled(travel, RADIUS);
  },
};

export default animation;
