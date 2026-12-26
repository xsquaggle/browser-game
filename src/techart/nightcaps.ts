/**
 * What hangs on the passengers of the night carriage: their caps, and a bear. Which way it hangs is worked out for each of them
 * by whoever draws them, with weight and swing. Here it goes over from the head to the tip of the cap, piece by piece.
 */
import { Quaternion, Vector3 } from 'three';
import type { Animation, Direction, PartPose } from './animation.ts';
import { bodyFrame, headFrame, passengerAnimation } from './postures.ts';

const ALONG = new Vector3(0, 1, 0);
/** A soft cap bends over with its tail, but stays on the head. In radians, for each piece. */
const CAP_BENDS = 0.16;
const PIECE_BENDS = 1.9;
/** Sitting upright, a tail falls to the back and not through the head. Out of the window, it falls over the brow. */
const BACK = 1.1;
/** A nightcap is pulled down over the ears. Of what lifts a hat off, this much lifts it. */
const LIFTS = 0.25;
/** How long an arm is, and how far it may reach to the side: there is a neighbour, or the end of the carriage. */
const ARM = 0.53;
const ROOM = 0.24;

export interface Night {
  child?: boolean;
  /** How many loose pieces their cap ends in. None without a cap. */
  tails?: number;
  /** Holds a bear out to the side by one paw. */
  bear?: boolean;
  /** Leans out of the window, with both hands on the sill. */
  out?: boolean;
}

/** How the piece before is turned, seen from the seat. */
const frame = new Quaternion();
const inverse = new Quaternion();
const turn = new Quaternion();
const none = new Quaternion();
const towards = new Vector3();

/** Turns a piece that points along +y from where the last one ends, until it hangs, or as far as it bends. */
function hang(pose: PartPose, from: Direction, to: Direction, share: number, bends: number, back = BACK): void {
  towards.set(from.x, from.y, from.z).lerp(to as Vector3, share);
  towards.x -= back * Math.max(0, -towards.y);
  towards.normalize().applyQuaternion(inverse.copy(frame).invert());
  turn.setFromUnitVectors(ALONG, towards);
  const angle = none.identity().angleTo(turn);
  if (angle > bends) turn.copy(none.slerp(turn, bends / angle));
  pose.rotation.setFromQuaternion(turn);
  frame.multiply(turn);
}

/** Draws an arm in while it points to the side, so that no hand goes through a wall. */
const cramped = (raise: Animation[string]): Animation[string] => (pose, input) => {
  raise(pose, input);
  pose.scale.y = Math.min(pose.scale.y, ROOM / (ARM * Math.max(1e-3, Math.abs(Math.sin(pose.rotation.x)))));
};

/** Sleepers sit like the passengers of the day train, and feel like them. */
export function sleeperAnimation({ child = false, tails = 0, bear = false, out = false }: Night): Animation {
  const { body, head, hat, 'arm-left': left, 'arm-right': right } = passengerAnimation(child) as Record<string, Animation[string]>;
  const animation: Record<string, Animation[string]> = { body: body!, head: head!, hat: hat!, 'arm-left': cramped(left!), 'arm-right': cramped(right!) };
  const back = out ? -BACK : BACK;
  if (tails > 0) {
    animation['hat'] = (pose, input) => {
      hat!(pose, input);
      pose.position.y *= LIFTS;
      headFrame(frame);
      hang(pose, input.hangs, input.hangs, 0, CAP_BENDS, back);
    };
    for (let i = 1; i <= tails; i++) animation[`tail-${i}`] = (pose, { hangs, trails }) => hang(pose, hangs, trails, (i - 1) / Math.max(1, tails - 1), PIECE_BENDS, back);
  }
  if (out) {
    animation['arm-left'] = (pose) => void pose.rotation.set(0.4, 0, 0.85);
    animation['arm-right'] = (pose) => void pose.rotation.set(-0.4, 0, 0.85);
  }
  if (bear) {
    animation['arm-left'] = (pose, { time, mood }) => {
      pose.rotation.set(2.2 + (mood === 'delight' ? 0.16 * Math.sin(time * 9) : 0), 0, 0);
      bodyFrame(frame).multiply(turn.setFromEuler(pose.rotation));
    };
    animation['bear'] = (pose, { hangs }) => hang(pose, hangs, hangs, 0, Math.PI);
  }
  return animation;
}
