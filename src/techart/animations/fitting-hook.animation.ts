/** The rope reaches out of sight while the hook is at work, and is short enough to be shown off otherwise. */
import type { Animation } from '../animation.ts';
import { FITTED } from '../fitting-moment.ts';

/** Metres. */
const LONG = 13;

const animation: Animation = {
  rope(pose, { sinceFitted }) {
    pose.scale.y = sinceFitted < FITTED.shakes ? LONG : 1;
  },
};

export default animation;
