import { Box3, Matrix4, PerspectiveCamera, Sphere, Vector3 } from 'three';
import { getModel } from '../models/registry.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { lookForModel } from './looks.ts';
import { ModelBatch, restMatrix } from './model-batch.ts';
import { Stage } from './stage.ts';

export interface TurntablePose {
  /** Degrees the model is turned. 0 shows its front, the +X face, turned a little. */
  turn: number;
  /** Degrees the camera looks down from. */
  tilt: number;
  animation: AnimationInput;
}

/** One model on its own, framed to fit and lit like the game. Also serves the gallery. */
export class Turntable {
  readonly stage = new Stage(400);
  readonly camera = new PerspectiveCamera(30, 1, 0.01, 1000);
  readonly #batch: ModelBatch;
  readonly #bounds: Sphere;

  constructor(modelId: string) {
    const animation = lookForModel(modelId).animation;
    this.#batch = new ModelBatch(
      this.stage.content,
      modelId,
      animation === null ? null : getAnimation(animation),
    );
    this.#bounds = boundsOf(modelId);
    this.stage.aimSun(this.#bounds.center, this.#bounds.radius * 1.5);
  }

  pose({ turn, tilt, animation }: TurntablePose, aspect: number): void {
    this.#batch.begin();
    this.#batch.add(new Matrix4().makeRotationY((turn * Math.PI) / 180), animation);
    this.#batch.end();

    const { center, radius } = this.#bounds;
    const { camera } = this;
    camera.aspect = aspect;
    const halfHeight = (camera.fov * Math.PI) / 360;
    const halfWidth = Math.atan(Math.tan(halfHeight) * aspect);
    // The margin leaves room for parts that move beyond their rest pose.
    const distance = (radius * 1.2) / Math.sin(Math.min(halfHeight, halfWidth));
    const down = (tilt * Math.PI) / 180;
    const around = Math.PI / 5;
    camera.position
      .set(Math.cos(down) * Math.cos(around), Math.sin(down), Math.cos(down) * Math.sin(around))
      .multiplyScalar(distance)
      .add(center);
    camera.near = distance / 100;
    camera.far = distance * 20;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
  }
}

/** A sphere around the model at rest, centred on the axis it turns around. */
function boundsOf(modelId: string): Sphere {
  const world = new Map<string, Matrix4>();
  const box = new Box3();
  for (const part of getModel(modelId)) {
    const matrix = restMatrix(part);
    const parent = part.parent === undefined ? undefined : world.get(part.parent);
    if (parent) matrix.premultiply(parent);
    world.set(part.name, matrix);
    part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox) box.union(part.geometry.boundingBox.clone().applyMatrix4(matrix));
  }
  const reach = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
  const center = new Vector3(0, (box.min.y + box.max.y) / 2, 0);
  return new Sphere(center, Math.hypot(reach, (box.max.y - box.min.y) / 2));
}
