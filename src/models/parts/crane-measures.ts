import { MACHINE_SPACE } from '../measures.ts';
import { TRACK } from './shed-measures.ts';
import { STOREY, TRAIN } from './train-parts.ts';

/** Heights of the crane over the strip on the stage, which its animation shares. A test compares them. */
export const CRANE = {
  /** Top of the rail on the arcade, and the arm above it. */
  rail: 23.4,
  arm: 25.6,
  /** Where the sling hangs in the hook when the machine stands in its bay. */
  eye: 7.4,
  /** How much higher everything hangs before it is let down. */
  lift: 5.5,
} as const;

/** The straps of the sling. Its animation says how low they reach. */
export const STRAPS = {
  /** Under the beam, which clears the tallest machine. */
  top: MACHINE_SPACE.top + 0.25,
  /** Where they end with nothing in them. */
  loose: 2.2,
  /** From the middle of the machine, along the strip. */
  apart: 0.92,
} as const;

const RING = 3.45;

/** The same crane with a longer arm, that holds the upper carriages while the lowest one leaves. */
export const CARRIAGE_CRANE = {
  /** From a carriage's floor to the ring on its roof. */
  ring: RING,
  /** Two chains, to the rings at both ends of the topmost roof. */
  rings: { x: 3, y: TRACK.top + TRAIN.lift + TRAIN.floor + STOREY * 2 + RING },
  /** From the rings up to the hook. */
  above: 2.7,
  /** Two storeys. */
  down: STOREY * 2,
} as const;
