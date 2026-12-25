/** Sags, and snaps straight at every stroke of the pistons. `amount` 0 to 1 lets it fall to the deck. */
import type { Animation, AnimationInput } from '../../animation.ts';
import { rolled } from '../../animation.ts';
import { CHAIN, DRIVE } from '../../drive.ts';

/** How far up the chain points while it holds. */
const HOLDS = Math.atan2(CHAIN.rise, CHAIN.reach);
/** How far its middle hangs down between two strokes, in metres. */
const SAGS = 0.3;
/** How far the plate jumps out of the deck when the chain snaps straight. */
const JUMPS = 0.02;

const smooth = (t: number): number => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

/** Where between two strokes the locomotive is, 0 to 1. There are two strokes to a turn of the big wheels. */
function stroke({ travel }: AnimationInput): number {
  return 1 - (((rolled(travel, DRIVE.radius) / Math.PI) % 1) + 1) % 1;
}

/** Taut at 0. It falls slack, hangs for more than half of the time, and is snapped straight at 1. */
const slack = (at: number) => (at < 0.12 ? 0 : at < 0.34 ? smooth((at - 0.12) / 0.22) : at < 0.92 ? 1 : (1 - at) / 0.08);

/** How far each half is turned against the straight line, for as long as the locomotive holds the other end. */
const sag = (input: AnimationInput) => Math.asin((SAGS * slack(stroke(input)) * pull(input)) / (CHAIN.long / 2));

/** How the chains lie once they are off: up over the ends of the sleepers, and the hooks against the rails, clear of the wheels. */
const LIES = { lower: -0.06, upper: -0.12, aside: 0.43 } as const;

/** From 1, held, to 0, on the deck. It drops like a stone, and bounces once. */
function height(amount: number): number {
  const t = Math.max(0, Math.min(1, amount)) * 1.4;
  return t < 1 ? 1 - t * t : 0.7 * (t - 1) * (1.4 - t);
}

/** 1 while the locomotive runs and is held. */
const pull = ({ amount, speed }: AnimationInput) => (amount > 0 ? 0 : Math.min(1, speed));
/** How far they have come to lie as LIES says. */
const lies = ({ amount }: AnimationInput) => smooth(amount * 1.4);

/** The half with the hook. `side` is 1 for the near chain and -1 for the far one, and both fall towards the rails. */
function loose(side: number): Animation[string] {
  return (pose, input) => {
    // Falling, the loose end goes first.
    const whips = 0.7 * Math.sin(Math.min(1, input.amount * 1.4) * Math.PI);
    pose.rotation.z = -2 * sag(input) + whips + LIES.upper * lies(input);
    pose.rotation.y = -side * LIES.aside * lies(input);
  };
}

export default {
  anchor(pose, input) {
    const since = stroke(input) / 0.12;
    pose.position.y = since < 1 ? JUMPS * (1 - since) * pull(input) : 0;
  },
  lower(pose, input) {
    const bend = sag(input);
    pose.rotation.z = -HOLDS * height(input.amount) + bend + LIES.lower * lies(input);
    // Both ends stay where they are, so what sags is a hair longer.
    pose.scale.x = 1 / Math.cos(bend);
  },
  near: loose(1),
  far: loose(-1),
} satisfies Animation;
