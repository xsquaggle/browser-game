/**
 * The boilers are the pipes of an organ. It stands on the ground to the right of the painted sky, and has room for six from
 * the start. Metres, from the middle of its front edge on the ground.
 */
export const ORGAN = {
  /** Its origin, from the left end of the stage. */
  at: { x: 60.4, y: -3.4, z: -12.4 },
  /** The case. */
  width: 8.2,
  depth: 2.6,
  height: 3.3,
  /**
   * One pipe for each step of steam, in the order in which they come: x, and how high its mouth's top stands. The outer ones
   * come first, so that the gap in the middle is seen to wait for the last and tallest.
   */
  pipes: [
    { x: -2.9, top: 8 },
    { x: 2.9, top: 8.6 },
    { x: -1.74, top: 10.6 },
    { x: 1.74, top: 11.4 },
    { x: -0.58, top: 13.4 },
    { x: 0.58, top: 15.2 },
  ],
  pipe: { z: -1.35, radius: 0.53, length: 13 },
  gauge: { x: -1.75, y: 1.85, radius: 1.12, from: -2.2, to: 2.2 },
} as const;
