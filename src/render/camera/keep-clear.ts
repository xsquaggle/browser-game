import type { Works } from '../works.ts';

/** Metres between the camera and the front of anything. */
const MARGIN = 1.5;
/** How steeply the camera is pushed back on the approach to something, in metres per metre. */
const SLOPE = 1.2;
/** The camera's lowest height over the shed's floor. */
const HEAD_HEIGHT = 1.2;

/**
 * The works are open towards the audience, so there is always room in front of them. This says
 * how far forward the camera has to be at a height and place along the works. The answer
 * rises gently before each solid, so the camera glides over it and never jumps.
 */
export function clearDepth(works: Works, x: number, y: number): number {
  let depth = works.bounds.max.z + MARGIN;
  for (const { min, max } of works.solids) {
    const aside = Math.max(min.x - x, x - max.x, 0);
    const above = Math.max(min.y - y, y - max.y, 0);
    depth = Math.max(depth, max.z + MARGIN - SLOPE * Math.max(0, Math.hypot(aside, above) - MARGIN));
  }
  return depth;
}

/** Moves a camera position out of whatever it is in, towards the audience. */
export function keepClear(works: Works, eye: { x: number; y: number; z: number }): void {
  const { hall } = works;
  eye.y = Math.max(eye.y, HEAD_HEIGHT);
  // Between the side walls, or in front of them.
  const beyond = Math.max(0, eye.z - hall.front) * 2 - MARGIN;
  eye.x = Math.max(hall.left - beyond, Math.min(hall.right + beyond, eye.x));
  eye.z = Math.max(eye.z, clearDepth(works, eye.x, eye.y));
}
