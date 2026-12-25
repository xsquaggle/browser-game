/**
 * The big wheels, and the rods between them. They push the rollers beneath, and with them the belt, for as long as
 * the train is bolted down. On rails they push the train instead. It looks the same.
 *
 * `amount` is 0 while it is bolted down, and 1 when it travels. Only then does the small axle turn.
 */
import type { Animation, AnimationInput, PartPose } from '../../animation.ts';
import { rolled } from '../../animation.ts';
import { DRIVE } from '../../drive.ts';

const REAR = 0.46;

/** The nose points at -x, so wheels that carry it there turn against those that carry the belt to +x. */
const angleOf = ({ travel }: AnimationInput): number => -rolled(travel, DRIVE.radius);

function driver(pose: PartPose, input: AnimationInput): void {
  pose.rotation.z = angleOf(input);
}

/** How far the rod from the pin tips, for its other end to stay level with the cylinder. */
const tip = (angle: number): number => Math.asin((DRIVE.throw * Math.sin(angle)) / DRIVE.connecting);

export default {
  'driver-1': driver,
  'driver-2': driver,
  coupling(pose, input) {
    const angle = angleOf(input);
    pose.position.x = Math.cos(angle) * DRIVE.throw;
    pose.position.y = Math.sin(angle) * DRIVE.throw;
  },
  connecting(pose, input) {
    const angle = angleOf(input);
    pose.position.x = Math.cos(angle) * DRIVE.throw;
    pose.position.y = Math.sin(angle) * DRIVE.throw;
    pose.rotation.z = tip(angle);
  },
  pistons(pose, input) {
    const angle = angleOf(input);
    pose.position.x = Math.cos(angle) * DRIVE.throw + DRIVE.connecting * (1 - Math.cos(tip(angle)));
  },
  rear(pose, { travel, amount }) {
    pose.rotation.z = -rolled(travel * Math.round(amount), REAR);
  },
} satisfies Animation;
