/**
 * Where the hoists run, in metres. A cart rolls along a rail behind the nets, over which a machine's rope hangs. The rope
 * takes it up between the works and the mountains.
 */
import { NET } from './shed-measures.ts';

/** The rail lies on top of the nets' rear posts. `top` is measured from the lowest point of the nets. */
export const HOIST_RAIL = { z: -4.86, thick: 0.14, top: NET.sag + 0.24 } as const;

/** The cart, from the rail up: half its length and width, its rim, and the ring by which the rope takes it. */
export const CART = { long: 0.56, wide: 0.37, floor: 0.3, rim: 0.8, ring: 1.62 } as const;

/**
 * The arm at a machine, measured from the middle of its bay on the strip's surface. `lane` is how far along the bay the rope
 * hangs. It differs from run to run, so that a cart on its way up passes the arms of the runs below.
 */
export const HOIST_ARM: Readonly<Record<string, { lane: number; pulley: number }>> = {
  stage: { lane: 0.7, pulley: 2.95 },
  ceiling: { lane: 0.05, pulley: 1.3 },
  floor: { lane: -0.6, pulley: 2.95 },
  return: { lane: -1.25, pulley: 1.3 },
};

/** The pulley's radius to the rope. The rope hangs from its right side. */
export const PULLEY = 0.3;
/** How far under the pulley the ring stops, when the cart is up. */
export const UP = 0.75;
