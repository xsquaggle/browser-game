/** Shares of the frame along its edges, 0 to 1, that something else covers. */
export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** However much is covered, the subject is fitted into at least this share of the frame. */
const LEAST_ROOM = 0.35;

/** The shares of the frame that are left, and their middle as in `CameraPose.shift`. */
export function roomIn({ top, right, bottom, left }: Readonly<Margins>): { width: number; height: number; x: number; y: number } {
  return {
    width: Math.max(LEAST_ROOM, 1 - left - right),
    height: Math.max(LEAST_ROOM, 1 - top - bottom),
    x: left - right,
    y: bottom - top,
  };
}
