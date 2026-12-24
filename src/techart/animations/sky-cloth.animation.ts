/** The sun is pulled along its wire, from the carriage window to a place over the locomotive. */
import type { Animation } from '../animation.ts';

/** As far as the wire goes: to the left, and up with it. */
const WAY = { x: -8.4, y: 2.91 } as const;

const animation: Animation = {
  sun(pose, { amount }) {
    const t = Math.max(0, Math.min(1, amount));
    const along = t * t * (3 - 2 * t);
    // Someone pulls it by hand, so it swings.
    const swing = Math.sin(t * Math.PI * 7) * 0.09 * Math.sin(t * Math.PI);
    pose.position.x = WAY.x * along;
    pose.position.y = WAY.y * along;
    pose.rotation.z = swing;
  },
};

export default animation;
