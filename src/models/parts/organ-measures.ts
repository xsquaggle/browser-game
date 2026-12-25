/**
 * The boilers are the pipes of an organ. It stands on the ground to the right of the painted sky, and has room for six from
 * the start. Metres, from the middle of its front edge on the ground.
 */
export const ORGAN = {
  /** Its origin, from the left end of the stage. Further forward lies the opening to the cellar. */
  at: { x: 60.8, y: -3.4, z: -14.2 },
  /** The case. */
  width: 5.7,
  depth: 2.4,
  height: 3.1,
  /**
   * One pipe for each step of steam, in the order in which they come: x, and how high its top stands. The outer ones come
   * first, so that the gap in the middle is seen to wait for the last.
   */
  pipes: [
    { x: -2.15, top: 7.9 },
    { x: 2.15, top: 7.9 },
    { x: -1.29, top: 10.5 },
    { x: 1.29, top: 10.5 },
    { x: -0.43, top: 13.3 },
    { x: 0.43, top: 13.3 },
  ],
  pipe: { z: -1.2, radius: 0.36, length: 10.4 },
  gauge: { x: 1.3, y: 1.72, radius: 1.02, from: -2.2, to: 2.2 },
} as const;
