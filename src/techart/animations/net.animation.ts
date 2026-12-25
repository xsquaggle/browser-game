/** The net falls open from the back rail, overshoots, and swings until it is still. */
import type { Animation } from '../animation.ts';

const animation: Animation = {
  net(pose, { amount }) {
    const t = Math.max(0, Math.min(1, amount));
    const open = Math.min(1, t / 0.45);
    const swing = t > 0.45 ? Math.sin((t - 0.45) * 26) * 0.22 * (1 - t) : 0;
    pose.scale.z = 0.04 + 0.96 * open * open;
    pose.scale.y = 1.5 - 0.5 * open + swing;
  },
};

export default animation;
