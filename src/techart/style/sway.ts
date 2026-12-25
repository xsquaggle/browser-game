import { look } from './poster-material.ts';

/**
 * After so many seconds everything that hangs is where it started. The shader rounds every pace to a tenth of a
 * turn per second for this, so that the seconds never grow too large to count finely.
 */
const ROUND = 20 * Math.PI;

/**
 * Lets everything swing that a model has hung up with `hung()`: sandbags, lamps. `shake` is how hard, 0 for not at
 * all and 1 for a hall that shakes its hardest, and `seconds` is the moment. Call it on every frame.
 */
export function setSway(shake: number, seconds: number): void {
  look.uSway.value.set(shake, seconds % ROUND);
}
