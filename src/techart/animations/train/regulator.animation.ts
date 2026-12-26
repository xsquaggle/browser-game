/**
 * First a crank, then a lever. `working` says which: 0 is the crank, which goes round with the belt,
 * and 1 is the regulator, which stands where `amount` puts it. In between, the one turns into the other.
 */
import type { Animation, AnimationInput } from '../../animation.ts';

const CELLS_PER_TURN = 4;
/** The lever's range, from shut on the left to wide open on the right. A hand that drags it uses the same. */
export const LEVER = { shut: 0.98, open: -0.98 } as const;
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

type Turning = Pick<AnimationInput, 'travel' | 'speed' | 'time'>;

/** While nobody has touched it, the crank rocks twice, rests, and rocks again. */
function rocking({ travel, speed, time }: Turning): number {
  if (travel > 0 || speed > 0) return 0;
  const at = time % 2.6;
  return at < 1.3 ? Math.sin((at / 1.3) * Math.PI * 4) * Math.sin((at / 1.3) * Math.PI) * 0.2 : 0;
}

/** How far the crank has gone round, in radians from straight up. */
export const crankAt = (input: Turning): number => WAITING - (input.travel / CELLS_PER_TURN) * Math.PI * 2 + rocking(input);

function turnOf(input: AnimationInput): number {
  const { working, amount } = input;
  const crank = crankAt(input);
  const lever = LEVER.shut + (LEVER.open - LEVER.shut) * amount;
  // Comes to rest at the lever's place by the way it was turning.
  const whole = Math.PI * 2;
  const ahead = (((crank - lever) % whole) + whole) % whole;
  return crank - ahead * smooth(working / 0.6);
}

const animation: Animation = {
  disc(pose, input) {
    pose.rotation.z = turnOf(input);
  },
  arm(pose, input) {
    const { working } = input;
    pose.rotation.z = turnOf(input);
    pose.scale.y = 1 + 0.2 * snap((working - 0.55) / 0.45);
  },
  handle(pose, input) {
    // Folds up to stand on the end of the arm, as its knob. It turns on its pin, so that its light stays at the upper left.
    const folded = smooth((input.working - 0.35) / 0.4);
    pose.rotation.x = (-Math.PI / 2) * folded;
    pose.rotation.z = (-turnOf(input) % (Math.PI * 2)) * (1 - folded) + 1.8 * folded;
    pose.position.z = -0.025 * folded;
  },
  arc(pose, { working }) {
    const out = working <= 0.4 ? 0.0001 : snap((working - 0.4) / 0.6);
    pose.scale.set(out, out, out);
  },
};

export default animation;
