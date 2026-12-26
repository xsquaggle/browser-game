/** How trees, sheep and houses sit in the cart of a hoist, so that nothing cuts through its tub or its rope. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { CART } from '../models/parts/hoist-measures.ts';
import type { Thing } from '../sim/index.ts';

interface Seat {
  /** Along the rail, above the rail, and to the front. */
  at: readonly [x: number, y: number, z: number];
  turn: number;
  /** To the left, and then to the front. */
  lean: number;
  tip: number;
}

/** What fits on a cart, and how large it is there. */
const SEATS: Readonly<Record<Thing, { size: number; seats: readonly Seat[] }>> = {
  // Trunks in the tub, and the lowest boughs over its rim.
  tree: {
    size: 0.68,
    seats: [
      { at: [-0.24, CART.rim + 0.02, 0.02], turn: 0.5, lean: 0.34, tip: 0.05 },
      { at: [0.31, CART.rim + 0.02, 0], turn: -0.4, lean: -0.44, tip: 0 },
      { at: [-0.04, CART.rim + 0.08, -0.2], turn: 0.2, lean: 0.06, tip: -0.46 },
      { at: [0.06, CART.rim + 0.06, 0.12], turn: 2.6, lean: -0.06, tip: 0.44 },
    ],
  },
  // Legs in the tub, one looking out to each end, and two on their backs.
  sheep: {
    size: 0.64,
    seats: [
      { at: [0.15, CART.rim, 0.07], turn: 0.08, lean: 0.03, tip: 0 },
      { at: [-0.27, CART.rim + 0.14, -0.08], turn: Math.PI + 0.2, lean: -0.34, tip: 0 },
      { at: [0.02, CART.rim + 0.33, 0.24], turn: -0.3, lean: 0.1, tip: 0.1 },
      { at: [0.04, CART.rim + 0.42, -0.24], turn: Math.PI + 0.2, lean: 0.05, tip: -0.1 },
    ],
  },
  // One stands under the handle, and two lie on top of it, to both sides of the rope.
  house: {
    size: 0.46,
    seats: [
      { at: [0, CART.rim - 0.13, 0], turn: 0.06, lean: 0.05, tip: 0 },
      { at: [-0.32, CART.rim + 0.38, 0.06], turn: 0.4, lean: 0.5, tip: 0 },
      { at: [0.32, CART.rim + 0.36, -0.02], turn: -0.35, lean: -0.55, tip: 0 },
    ],
  },
};

const place = new Vector3(), turned = new Quaternion(), lean = new Euler(), scale = new Vector3();

export const seatsFor = (thing: Thing): number => SEATS[thing].seats.length;

/** Where a thing sits, measured from the cart's wheels. `size` is what it has on the land. */
export function seatFor(thing: Thing, seat: number, size: number, out: Matrix4): Matrix4 {
  const { size: share, seats } = SEATS[thing];
  const { at, turn, lean: left, tip } = seats[seat]!;
  return out.compose(place.set(...at), turned.setFromEuler(lean.set(tip, turn, left, 'ZXY')), scale.setScalar(size * share));
}
