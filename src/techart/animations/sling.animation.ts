/**
 * The straps are as long as the machine in them needs: `amount` is how far up they are taken, from
 * hanging right down, 0, to hardly there, 1. `strapsFor()` says how far that is for each machine.
 */
import type { Animation } from '../animation.ts';

/** As STRAPS in src/models/parts/crane-measures.ts. */
export const TOP = 4.85;
export const LOOSE = 2.2;
/** How low they reach at 0. */
const LOWEST = 1;

/** Where the frame of each machine lies under the straps. A test measures the models. */
export const CROWNS: Readonly<Record<string, number>> = {
  crimper: 4.36,
  flocker: 2.67,
  planter: 1.28,
  shaker: 1.72,
  shepherd: 1.92,
  'village-press': 3.6,
  'weather-loft': 3,
};

const amountAt = (height: number): number => (height - LOWEST) / (TOP - LOWEST);
const heightAt = (amount: number): number => LOWEST + (TOP - LOWEST) * Math.max(0, Math.min(0.95, amount));

/** The `amount` with which the sling holds a machine by its frame, or hangs empty. */
export const strapsFor = (kind: string | null): number => amountAt((kind !== null && CROWNS[kind]) || LOOSE);

const animation: Animation = {
  straps(pose, { amount }) {
    pose.scale.y = (TOP - heightAt(amount)) / (TOP - LOOSE);
  },
  shackles(pose, { amount }) {
    pose.position.y = heightAt(amount) - LOOSE;
  },
};

export default animation;
