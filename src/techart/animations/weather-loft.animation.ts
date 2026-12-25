/**
 * Somebody pulls the straps: in a tenth of a second they bite into the cloud. It holds for a moment while the
 * paper swells out to the sides, and the sieve under it shakes the snow out. Then the cloud breathes in again.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** Snow falls from the squeeze until the machine has charged this far again, and as long the sieve shakes. */
export const SNOWS_UNTIL = 0.6;
/**
 * The cloud when the straps are tightest, as a part of its size at rest. The straps go down further than it
 * does, and each part of the cloud draws back from them, so that they bite in and nothing covers them. The
 * model shapes the straps to fit.
 */
export const TIGHT = { across: 1.18, tall: 0.74, along: 0.93, straps: 0.68 };
/** Seconds that the pull takes. */
const PULL = 0.1;
/** What the renderer gives for a machine that has not struck yet. */
const NEVER = 1e6;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** 0 to 1 at contact. On a fast strip the pull starts with the beat. */
function pull({ beat, striking, speed }: AnimationInput): number {
  const cells = Math.max(0.05, Math.min(0.9, PULL * speed));
  return striking * smooth(1 - (1 - beat) / cells);
}

/** How tight the straps still are from the last pull: 1 while it holds, 0 at rest, and a little less at the top of the breath. */
function left({ charge }: AnimationInput): number {
  const breath = clamp((charge - 0.14) / 0.86);
  return 1 - smooth(breath / 0.85) - 0.1 * Math.sin(clamp((breath - 0.6) / 0.4) * Math.PI);
}

const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

/** The straps, and the height of the cloud with them. */
const tightness = (input: AnimationInput): number => mix(left(input), 1, pull(input));

/** The paper goes to the sides a moment later, a little too far at first. */
function swelling(input: AnimationInput): number {
  const { sinceStrike: t } = input;
  return mix(left(input) * (1 - 0.6 * Math.exp(-t * 10) * Math.cos(t * 16)), 0.4, pull(input));
}

function bulge(pose: PartPose, input: AnimationInput): void {
  const tight = tightness(input);
  pose.scale.set(mix(1, TIGHT.across, swelling(input)), mix(1, TIGHT.tall, tight), mix(1, TIGHT.along, tight));
}

const animation: Animation = {
  'cloud-front': bulge,
  'cloud-middle': bulge,
  'cloud-back': bulge,
  straps(pose, input) {
    pose.scale.y = mix(1, TIGHT.straps, tightness(input));
  },
  sieve(pose, { charge, sinceStrike }) {
    if (sinceStrike >= NEVER) return;
    const shakes = 1 - smooth((charge - SNOWS_UNTIL / 2) / (SNOWS_UNTIL / 2));
    pose.position.x = Math.sin(sinceStrike * 30) * shakes * 0.12;
    pose.rotation.y = Math.sin(sinceStrike * 30) * shakes * 0.02;
  },
};

export default animation;
