/** The heap rises in the Pit by the share of the roll that has gone into it. */
import type { Animation } from '../animation.ts';

/** The heap's own height, and how much of it shows over the floor before anything has fallen. */
const HEIGHT = 9.8;
const START = 0.9;
const PIECES = 4;

/** A piece is hidden until its top reaches the floor, so nothing is drawn deep below. */
function piece(number: number): Animation[string] {
  const top = (number / PIECES) * HEIGHT + 0.6;
  return (pose, { amount }) => {
    const share = Math.max(0, Math.min(1, amount));
    // It spreads as it grows, so the last metres are slower than the first.
    const y = START - HEIGHT + (HEIGHT - START) * Math.sqrt(share);
    pose.position.y = y;
    pose.scale.setScalar(y + top > 0 ? 1 : 0);
  };
}

const animation: Animation = { 'heap-1': piece(1), 'heap-2': piece(2), 'heap-3': piece(3), 'heap-4': piece(4) };

export default animation;
