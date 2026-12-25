/**
 * The mittens go wherever the Shaker's beaters go. Between a beater and the slats the wool is squashed flat,
 * and it swells up again as the beater leaves, a little too far at first.
 */
import { Euler, Vector3 } from 'three';
import type { Animation, AnimationInput, PartPose } from '../animation.ts';
import { nuts } from '../fitting-moment.ts';
import shaker from './shaker.animation.ts';

/** The model is built from the same numbers, and a test holds them to the Shaker's. In metres and radians. */
export const FELT = {
  /** From the axle back to where the canes leave the handle and whip, and how far the handle points to the side. */
  neck: 0.745,
  aside: 0.6972,
  /** The canes lie this much nearer to the slats than the handle, with this much wool on them at rest and when squashed. */
  sink: 0.07,
  thick: 0.44,
  flat: 0.17,
};
/** How far a beater turns from lying on the slats to standing up, as in the Shaker's model. */
const UPRIGHT = (76 * Math.PI) / 180;
/** Where the wool touches the slats first, counted from there on. */
const HEEL = 0.05;
/** What is squeezed out in the middle goes to the sides. */
const BULGE = 0.09;

const beater: PartPose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3() };

const mitten = (name: 'first' | 'second', side: 1 | -1) => (pose: PartPose, input: AnimationInput): void => {
  shaker[`handle-${name}`]!(beater, input);
  const swing = beater.rotation.x;
  shaker[`head-${name}`]!(beater, input);
  const turned = swing + beater.rotation.x;
  // The wool has as much room as there is between the canes and the slats.
  const neckUp = FELT.neck * Math.sin(UPRIGHT - swing);
  const squash = Math.min(1, (FELT.flat + neckUp + HEEL * Math.sin(UPRIGHT - turned)) / FELT.thick);
  // Out of the plane that the beater lies in, about the neck, where the head whips.
  pose.position.set(
    0,
    FELT.neck * (Math.sin(swing) - Math.sin(turned)) + FELT.sink * Math.cos(turned),
    FELT.neck * (Math.cos(turned) - Math.cos(swing)) + FELT.sink * Math.sin(turned),
  );
  pose.rotation.set(turned, -side * FELT.aside, 0);
  const wide = 1 + BULGE * (1 - squash);
  pose.scale.set(wide, squash, wide);
};

const animation: Animation = { ...nuts, 'mitten-first': mitten('first', -1), 'mitten-second': mitten('second', 1) };

export default animation;
