/**
 * The boilers are the pipes of an organ. It stands on the ground to the right of the painted sky, and has room for all five
 * from the start. Metres, from the middle of its front edge on the ground.
 */
export const ORGAN = {
  /** Its origin, from the left end of the stage. Further forward lies the opening to the cellar. */
  at: { x: 60.8, y: -3.4, z: -14.2 },
  /** The case. */
  width: 5.7,
  depth: 2.4,
  height: 3.1,
  /**
   * One pipe for each step of steam, in the order in which they come: x, and how high its top stands. They come from left to
   * right, so the first three already climb like an organ's, and the rest is seen to be missing.
   */
  pipes: [
    { x: -1.96, top: 7.9 },
    { x: -0.98, top: 10.4 },
    { x: 0, top: 13.6 },
    { x: 0.98, top: 10.4 },
    { x: 1.96, top: 7.9 },
  ],
  pipe: { z: -1.2, radius: 0.4, length: 10.4 },
  gauge: { x: 1.3, y: 1.72, radius: 1.02, from: -2.2, to: 2.2 },
} as const;
