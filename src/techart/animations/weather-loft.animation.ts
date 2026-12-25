/**
 * The cloud breathes in slowly. Then the straps pull tight: they bite into it and it bulges out between
 * them, wobbles like the soft thing it is, and the sieve under it shakes the snow out.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** Snow falls from the squeeze until the machine has charged this far again, and as long the sieve shakes. */
export const SNOWS_UNTIL = 0.6;
/**
 * The cloud when the straps are tightest, as a part of its size at rest. The straps go down further than it
 * does, and each part of the cloud draws back from them, so that they bite in and nothing covers them. The
 * model shapes the straps to fit.
 */
export const TIGHT = { across: 1.11, tall: 0.88, along: 0.93, straps: 0.75 };
/** What the renderer gives for a machine that has not struck yet. */
const NEVER = 1e6;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** How tight the straps are, from 0 at rest to 1 at the strike, and a little to both sides as the cloud wobbles. */
function tightness({ beat, striking, charge, sinceStrike }: AnimationInput): number {
  const pull = striking * smooth((beat - 0.7) / 0.3);
  const wobble = Math.sin(sinceStrike * 19) * Math.exp(-sinceStrike * 5) * 0.22;
  return Math.max(pull, 1 - smooth((charge - 0.08) / 0.84)) - wobble;
}

/** What it loses in height it gains to the sides, beside the straps. */
function bulge(pose: PartPose, input: AnimationInput): void {
  const tight = tightness(input);
  pose.scale.set(1 + (TIGHT.across - 1) * tight, 1 + (TIGHT.tall - 1) * tight, 1 + (TIGHT.along - 1) * tight);
}

const animation: Animation = {
  'cloud-front': bulge,
  'cloud-middle': bulge,
  'cloud-back': bulge,
  straps(pose, input) {
    pose.scale.y = 1 + (TIGHT.straps - 1) * tightness(input);
  },
  sieve(pose, { charge, sinceStrike }) {
    if (sinceStrike >= NEVER) return;
    const shakes = 1 - smooth((charge - SNOWS_UNTIL / 2) / (SNOWS_UNTIL / 2));
    pose.position.x = Math.sin(sinceStrike * 30) * shakes * 0.12;
    pose.rotation.y = Math.sin(sinceStrike * 30) * shakes * 0.02;
  },
};

export default animation;
