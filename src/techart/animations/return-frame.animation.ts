/** Up the posts from the cellar floor, past its place, and back down onto the catches. */
import type { Animation } from '../animation.ts';

/** How far under its place it lies at rest, on the floor. As LOW in src/models/return-frame.model.ts. */
export const LOW = 5.6;

const animation: Animation = {
  frame(pose, { amount }) {
    const t = Math.max(0, Math.min(1, amount));
    const rise = Math.min(1, t / 0.8);
    const over = Math.sin(Math.max(0, (t - 0.72) / 0.28) * Math.PI) * 0.22;
    pose.position.y = LOW * rise * rise * (3 - 2 * rise) + over;
  },
};

export default animation;
