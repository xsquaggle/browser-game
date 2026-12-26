/** The rope is as long as it has to be to reach the roof: `amount` 1 is `LENGTH`. The scene moves all of it. */
import type { Animation } from '../animation.ts';

/** Metres from its place on the frame of the mountains to the roof, up in the dark. */
export const LENGTH = 27.3;
/** Where the rope begins, on top of the eye. */
const TIED = 1;

const animation: Animation = {
  rope(pose, { amount }) {
    pose.position.y = TIED;
    pose.scale.y = Math.max(1.5, LENGTH * amount - TIED);
  },
};

export default animation;
