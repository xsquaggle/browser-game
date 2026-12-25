/**
 * The mittens go wherever the Shaker's beaters go. Between a beater and the slats the wool is squashed flat,
 * and it swells up again as the beater leaves.
 */
import { Euler, Quaternion, Vector3 } from 'three';
import type { Animation, AnimationInput, PartPose } from '../animation.ts';
import { nuts } from '../fitting-moment.ts';
import shaker from './shaker.animation.ts';

/** The model is built from the same numbers, and a test holds them to the Shaker's. In metres and radians. */
export const FELT = {
  /** From the axle back to where the canes leave the handle and whip, and how far out the handle points. */
  neck: 0.745,
  aside: 0.6972,
  /** The canes lie this much nearer to the slats than the handle, and are half as thick as `cane`. This much wool is on either side. */
  sink: 0.07,
  cane: 0.17,
  thick: 0.44,
};
/** How far a beater turns from lying on the slats to standing up, as in the Shaker's model. */
export const UPRIGHT = (76 * Math.PI) / 180;
/** Where the wool touches the slats first, counted from there on. */
const HEEL = 0.05;
/** The upper side gives way as well, by this share of the lower one. What is squeezed out goes to the sides. */
const GIVES = 0.5;
const BULGE = 0.12;

const beater: PartPose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3() };
const turn = new Quaternion();

/** `aside` is how far the mitten has been turned out of the plane that its beater swings in. */
function mitten(name: 'first' | 'second', aside: number): (pose: PartPose, input: AnimationInput) => void {
  const [across, along] = [Math.sin(aside), Math.cos(aside)];
  const axle = new Vector3(along, 0, across);
  return (pose, input) => {
    shaker[`handle-${name}`]!(beater, input);
    const swing = beater.rotation.x;
    shaker[`head-${name}`]!(beater, input);
    const turned = swing + beater.rotation.x;
    // Below the canes the wool has as much room as there is up to the slats.
    const room = FELT.cane + FELT.neck * Math.sin(UPRIGHT - swing) + HEEL * Math.sin(UPRIGHT - turned);
    const below = Math.min(FELT.thick, room);
    const above = FELT.thick - (FELT.thick - below) * GIVES;
    const squash = (below + above) / (2 * FELT.thick);
    const middle = FELT.sink + (below - above) / 2;
    // The head whips about the neck.
    const up = FELT.neck * (Math.sin(swing) - Math.sin(turned)) + middle * Math.cos(turned);
    const back = FELT.neck * (Math.cos(turned) - Math.cos(swing)) + middle * Math.sin(turned);
    pose.position.set(-back * across, up, back * along);
    pose.rotation.setFromQuaternion(turn.setFromAxisAngle(axle, turned));
    const wide = 1 + BULGE * (1 - squash);
    pose.scale.set(wide, squash, wide);
  };
}

const animation: Animation = { ...nuts, 'mitten-first': mitten('first', FELT.aside), 'mitten-second': mitten('second', -FELT.aside) };

export default animation;
