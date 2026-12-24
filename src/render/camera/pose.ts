import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';

/** Where a camera is, what it looks at, and how wide it sees. */
export interface CameraPose {
  eye: Vector3;
  target: Vector3;
  /** Degrees from top to bottom of the frame. */
  fov: number;
}

export function createPose(eye: readonly number[] = [0, 0, 1], target: readonly number[] = [0, 0, 0], fov = 40): CameraPose {
  return { eye: new Vector3().fromArray(eye as number[]), target: new Vector3().fromArray(target as number[]), fov };
}

export function copyPose(to: CameraPose, from: Readonly<CameraPose>): CameraPose {
  to.eye.copy(from.eye);
  to.target.copy(from.target);
  to.fov = from.fov;
  return to;
}

/** `to` becomes the pose that lies `share` of the way from `a` to `b`. */
export function mixPoses(to: CameraPose, a: Readonly<CameraPose>, b: Readonly<CameraPose>, share: number): CameraPose {
  to.eye.lerpVectors(a.eye, b.eye, share);
  to.target.lerpVectors(a.target, b.target, share);
  to.fov = a.fov + (b.fov - a.fov) * share;
  return to;
}

export function applyPose(camera: PerspectiveCamera, pose: Readonly<CameraPose>, aspect: number): void {
  camera.position.copy(pose.eye);
  camera.lookAt(pose.target);
  // Near things need a near plane close by. Far away it can move out, which sharpens depth.
  const distance = pose.eye.distanceTo(pose.target);
  const near = Math.min(0.5, Math.max(0.05, distance / 100));
  if (camera.fov !== pose.fov || camera.aspect !== aspect || camera.near !== near) {
    camera.fov = pose.fov;
    camera.aspect = aspect;
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
}

/** Slow at both ends. */
export function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}
