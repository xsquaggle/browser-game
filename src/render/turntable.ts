import { Box3, Matrix4, PerspectiveCamera, Sphere, Vector3 } from 'three';
import { WORK_LAMP } from '../models/parts/machine-parts.ts';
import { getModel } from '../models/registry.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { inks } from '../techart/style/inks.ts';
import { lookForModel } from './looks.ts';
import { ModelBatch, restMatrices } from './model-batch.ts';
import { Stage } from './stage.ts';

export interface TurntablePose {
  /** Degrees the model is turned. 0 shows its front, the +X face, turned a little. */
  turn: number;
  /** Degrees the camera looks down from. */
  tilt: number;
  animation: AnimationInput;
  /** `day` is the light on the stage. `night` is backstage, with a work lamp above. */
  light?: 'day' | 'night';
}

/** One model on its own, framed to fit and lit like the game. Also serves the gallery. */
export class Turntable {
  readonly stage = new Stage(400);
  readonly camera = new PerspectiveCamera(30, 1, 0.01, 1000);
  readonly #batch: ModelBatch;
  readonly #bounds: Sphere;
  /** Lowest point. Parts of a machine reach below the strip. */
  readonly #foot: number;

  constructor(modelId: string) {
    const animation = lookForModel(modelId).animation;
    this.#batch = new ModelBatch(
      this.stage.content,
      modelId,
      animation === null ? null : getAnimation(animation),
    );
    const box = boxOf(modelId);
    this.#bounds = boundsOf(box);
    this.#foot = Math.min(0, box.min.y);
    this.stage.backdrop.position.y = this.#foot;
    this.stage.light.aimSun(this.#bounds.center, this.#bounds.radius * 1.5);
  }

  pose({ turn, tilt, animation, light = 'day' }: TurntablePose, aspect: number): void {
    const angle = (turn * Math.PI) / 180;
    this.#switchTo(light, angle);
    this.#batch.begin();
    this.#batch.add(new Matrix4().makeRotationY(angle), animation);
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

  #switchTo(light: 'day' | 'night', angle: number): void {
    const rig = this.stage.light;
    if (light === 'day') {
      this.stage.setFloor('lilac', inks.lilac.day[0]);
      rig.setDay(new Vector3(-1e6, -1e6, -1e6), new Vector3(1e6, 1e6, 1e6));
      rig.setLamps([], [], 0, 1);
      return;
    }
    this.stage.setFloor('navy', inks.navy.night[1]);
    rig.setNight();
    const { center, radius } = this.#bounds;
    const top = center.y * 2 - this.#foot;
    // Where every machine has its own lamp, or a little above anything smaller.
    const lamp = new Vector3(radius * 0.3, top + 2.4, radius * 0.3);
    if (top > 3) lamp.set(WORK_LAMP.x, WORK_LAMP.y, WORK_LAMP.z);
    const { x, y, z } = lamp.applyAxisAngle(new Vector3(0, 1, 0), angle);
    rig.setLamps([{ x, y, z, power: 1 }], [], x - 50, 100);
  }
}

/** The model's size at rest. */
function boxOf(modelId: string): Box3 {
  const parts = getModel(modelId);
  const rest = restMatrices(parts);
  const box = new Box3();
  for (const [i, { geometry }] of parts.entries()) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!.clone().applyMatrix4(rest[i]!));
  }
  return box;
}

/** A sphere around that, centred on the axis the model turns around. */
function boundsOf(box: Box3): Sphere {
  const reach = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
  const center = new Vector3(0, (box.min.y + box.max.y) / 2, 0);
  return new Sphere(center, Math.hypot(reach, (box.max.y - box.min.y) / 2));
}
