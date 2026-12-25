import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';

/** Where a camera is, what it looks at, and how wide it sees. */
export interface CameraPose {
  eye: Vector3;
  target: Vector3;
  /** Degrees from top to bottom of the frame. */
  fov: number;
  /**
   * Where in the frame the target is, from the middle, in halves of the frame: x to the right, y
   * up. Moves the picture like a shifted lens, so nothing leans or bends.
   */
  shift: { x: number; y: number };
}

export function createPose(eye: readonly number[] = [0, 0, 1], target: readonly number[] = [0, 0, 0], fov = 40): CameraPose {
  return { eye: new Vector3().fromArray(eye as number[]), target: new Vector3().fromArray(target as number[]), fov, shift: { x: 0, y: 0 } };
}

export function copyPose(to: CameraPose, from: Readonly<CameraPose>): CameraPose {
  to.eye.copy(from.eye);
  to.target.copy(from.target);
  to.fov = from.fov;
  to.shift.x = from.shift.x;
  to.shift.y = from.shift.y;
  return to;
}

/** `to` becomes the pose that lies `share` of the way from `a` to `b`. */
export function mixPoses(to: CameraPose, a: Readonly<CameraPose>, b: Readonly<CameraPose>, share: number): CameraPose {
  to.eye.lerpVectors(a.eye, b.eye, share);
  to.target.lerpVectors(a.target, b.target, share);
  to.fov = a.fov + (b.fov - a.fov) * share;
  to.shift.x = a.shift.x + (b.shift.x - a.shift.x) * share;
  to.shift.y = a.shift.y + (b.shift.y - a.shift.y) * share;
  return to;
}

export function applyPose(camera: PerspectiveCamera, pose: Readonly<CameraPose>, aspect: number): void {
  camera.position.copy(pose.eye);
  camera.lookAt(pose.target);
  // Near things need a near plane close by. Far away it can move out, which sharpens depth.
  const distance = pose.eye.distanceTo(pose.target);
  const near = Math.min(0.5, Math.max(0.05, distance / 100));
  camera.fov = pose.fov;
  camera.near = near;
  shiftLens(camera, aspect, pose.shift);
  camera.updateMatrixWorld();
}

/** Sets the camera's aspect, and where in the frame it aims, as CameraPose explains. */
export function shiftLens(camera: PerspectiveCamera, aspect: number, { x, y }: CameraPose['shift']): void {
  // In a frame of height 1. This also works out the projection.
  camera.setViewOffset(aspect, 1, (-x * aspect) / 2, y / 2, aspect, 1);
}

/** Slow at both ends. */
export function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}
