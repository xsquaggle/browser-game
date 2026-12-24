/**
 * First a crank, then a lever. `working` says which: 0 is the crank, which goes round with the belt,
 * and 1 is the regulator, which stands where `amount` puts it. In between, the one turns into the other.
 */
import type { Animation, AnimationInput } from '../../animation.ts';

const CELLS_PER_TURN = 4;
/** The lever's range, from shut on the left to wide open on the right. */
const SHUT = 0.98;
const OPEN = -0.98;
/** Where the crank waits: at two o'clock, so that it looks about to fall. */
const WAITING = -1.05;

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** Past its goal and back, for things that snap into place. */
const snap = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.cos(x * Math.PI * 2.5) * (1 - x) ** 2;
};

/** While nobody has touched it, the crank rocks twice, rests, and rocks again. */
function rocking({ travel, speed, time }: AnimationInput): number {
  if (travel > 0 || speed > 0) return 0;
  const at = time % 2.6;
  return at < 1.3 ? Math.sin((at / 1.3) * Math.PI * 4) * Math.sin((at / 1.3) * Math.PI) * 0.2 : 0;
}

function turnOf(input: AnimationInput): number {
  const { travel, working, amount } = input;
  const crank = WAITING - (travel / CELLS_PER_TURN) * Math.PI * 2 + rocking(input);
  const lever = SHUT + (OPEN - SHUT) * amount;
  // Comes to rest at the lever's place by the way it was turning.
  const whole = Math.PI * 2;
  const ahead = (((crank - lever) % whole) + whole) % whole;
  return crank - ahead * smooth(working / 0.6);
}

const animation: Animation = {
  disc(pose, input) {
    pose.rotation.z = turnOf(input);
    // The arrow has said what it had to say. The lever keeps only a boss.
    const small = 1 - 0.5 * smooth((input.working - 0.4) / 0.5);
    pose.scale.set(small, small, 1);
  },
  arm(pose, input) {
    const { working } = input;
    pose.rotation.z = turnOf(input);
    pose.scale.y = 1 + 0.35 * snap((working - 0.55) / 0.45);
  },
  handle(pose, { working }) {
    // Folds up to stand on the end of the arm, as its knob.
    pose.rotation.x = (-Math.PI / 2) * smooth((working - 0.35) / 0.4);
    pose.position.z = -0.025 * smooth((working - 0.35) / 0.4);
  },
  arc(pose, { working }) {
    const out = working <= 0.4 ? 0.0001 : snap((working - 0.4) / 0.6);
    pose.scale.set(out, out, out);
  },
};

export default animation;
