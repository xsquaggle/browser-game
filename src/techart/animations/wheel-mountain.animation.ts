/** Turns with the mountain strip and never slips on it. */
import { rolled } from '../animation.ts';
import type { Animation } from '../animation.ts';

/** From the axle to the strip, as in WHEEL_RADIUS of src/models/measures.ts. */
const RADIUS = 32 / Math.PI;

const animation: Animation = {
  wheel(pose, { travel }) {
    pose.rotation.z = rolled(travel, RADIUS);
  },
};

export default animation;
