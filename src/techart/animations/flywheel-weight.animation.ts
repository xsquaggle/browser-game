import type { Animation } from '../animation.ts';
import { WEIGHTS } from '../gearing.ts';

/** Out along its spoke, from the hub to the rim. The wheel carries it around, see `Drive`. */
const animation: Animation = {
  weight(pose, { amount }) {
    pose.position.y = WEIGHTS.hub + (WEIGHTS.rim - WEIGHTS.hub) * amount;
  },
};

export default animation;
