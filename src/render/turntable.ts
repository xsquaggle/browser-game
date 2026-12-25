import { Box3, Matrix4, Mesh, PerspectiveCamera, Sphere, Vector3 } from 'three';
import { boundsOf } from '../models/bounds.ts';
import { block, ink } from '../models/kit.ts';
import { BAY, FITTINGS, STRIP_THICKNESS, STRIP_WIDTH } from '../models/measures.ts';
import { getModel } from '../models/registry.ts';
import type { Model } from '../models/types.ts';
import { getAnimation } from '../techart/animation.ts';
import type { Animation } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { inks } from '../techart/style/inks.ts';
import { roomIn } from './camera/margins.ts';
import type { Margins } from './camera/margins.ts';
import { shiftLens } from './camera/pose.ts';
import { demoInput } from './demo.ts';
import { InstancePool } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { lookForModel } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { Rig } from './rig.ts';
import { Stage } from './stage.ts';

export interface TurntablePose {
  /** Degrees the model is turned. 0 shows its front, the +X face, turned a little. */
  turn: number;
  /** Degrees the camera looks down from. */
  tilt: number;
  /** Seconds into a steady run, for the animation. */
  seconds: number;
  /** Shows it upside down, as it hangs from the strip on the way home. */
  hanging?: boolean;
  /** Shows the far shape of a scenery model. */
  far?: boolean;
  /** `day` is the light on the stage. `night` is backstage, where machines have their lamp on. */
  light?: 'day' | 'night';
}

/** Degrees from the +X axis, towards the audience, at which the camera stands. */
export const AROUND = 36;

/**
 * The turn that shows a hanging model from the side that `turn` shows of the standing one, and the other way round.
 * Turning a model over swaps its left and its right, and would show its back otherwise.
 */
export const turnedOver = (turn: number) => 180 - 2 * AROUND - turn;

const NOTHING: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
const LOOK: InstanceLook = { glow: 1, snow: 0, highlight: 0, seed: 0.5 };
/** The model that shows what snow does. */
const SNOWED = 'snow';

/** One model on its own, framed to fit and lit like the game. Also serves the gallery. */
export class Turntable {
  readonly stage = new Stage(400);
  readonly camera = new PerspectiveCamera(30, 1, 0.01, 1000);
  readonly #batch: ModelBatch;
  readonly #far: InstancePool | null = null;
  readonly #bounds: Sphere;
  readonly #strip: Mesh | null = null;
  readonly #snowed: boolean;
  /** How far the model is raised, so that what a machine has below the strip clears the floor. */
  readonly #lift: number;
  /** The upright axis that the model turns around, in its own space. */
  readonly #axis: Vector3;

  constructor(modelId: string) {
    const model = getModel(modelId);
    this.#snowed = modelId === SNOWED;
    const { animation } = lookForModel(modelId);
    const moves = animation === null ? null : getAnimation(animation);
    this.#batch = new ModelBatch(this.stage.content, modelId, moves);
    this.#lift = model.class === 'scenery' ? 0 : Math.max(0, -boundsOf(model).min.y);
    const { axis, sphere } = surround(model, moves);
    this.#axis = axis;
    this.#bounds = sphere;
    this.#bounds.center.y += this.#lift;
    this.stage.light.aimSun(this.#bounds.center, this.#bounds.radius * 1.5);

    if (model.class === 'scenery') {
      this.#far = new InstancePool(this.stage.content, model.far, materialFor(model.parts[0].material).surface);
    }
    if (model.class === 'machine') {
      // A bay of bare strip, to show what the machine stands over.
      const bay = ink(block(BAY, STRIP_THICKNESS, STRIP_WIDTH, { bevel: 0.01 }), 'paper');
      this.#strip = new Mesh(bay.translate(0, -STRIP_THICKNESS, 0), materialFor('solid').surface);
      this.#strip.matrixAutoUpdate = false;
      this.#strip.castShadow = this.#strip.receiveShadow = true;
      this.stage.backdrop.add(this.#strip);
    }
  }

  pose({ turn, tilt, seconds, hanging = false, far = false, light = 'day' }: TurntablePose, aspect: number, covered: Readonly<Margins> = NOTHING): void {
    const { center, radius } = this.#bounds;
    const place = new Matrix4().makeRotationY((turn * Math.PI) / 180).setPosition(0, hanging ? center.y * 2 - this.#lift : this.#lift, 0);
    if (hanging) place.multiply(new Matrix4().makeRotationZ(Math.PI));
    place.multiply(new Matrix4().makeTranslation(-this.#axis.x, 0, -this.#axis.z));
    this.#strip?.matrix.copy(place);
    this.#switchTo(light, place);

    this.#batch.begin();
    this.#far?.begin();
    if (far && this.#far) this.#far.add(place, LOOK);
    // Snow slides off whatever is turned over.
    else this.#batch.add(place, demoInput(seconds), { ...LOOK, snow: this.#snowed && !hanging ? 1 : 0 });
    this.#batch.end();
    this.#far?.end();

    const { camera } = this;
    const { width, height, x, y } = roomIn(covered);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const halfHeight = Math.atan(half * height);
    const halfWidth = Math.atan(half * aspect * width);
    // The margin leaves room for parts that move beyond their rest pose.
    const distance = (radius * 1.2) / Math.sin(Math.min(halfHeight, halfWidth));
    const down = (tilt * Math.PI) / 180;
    const around = (AROUND * Math.PI) / 180;
    camera.position
      .set(Math.cos(down) * Math.cos(around), Math.sin(down), Math.cos(down) * Math.sin(around))
      .multiplyScalar(distance)
      .add(center);
    camera.near = distance / 100;
    camera.far = distance * 20;
    camera.lookAt(center);
    shiftLens(camera, aspect, { x, y });
  }

  #switchTo(light: 'day' | 'night', place: Matrix4): void {
    const rig = this.stage.light;
    if (light === 'day') {
      this.stage.setFloor('lilac', inks.lilac.day[0]);
      rig.setDay();
      rig.setLamps([], [], 0, 1);
      return;
    }
    this.stage.setFloor('navy', inks.navy.night[1]);
    rig.setNight();
    // Only machines have a lamp. Everything else is seen by the light of the moon.
    const { x, y, z } = new Vector3().copy(FITTINGS['work-lamp']).applyMatrix4(place);
    const up = place.elements[5]! < 0;
    rig.setLamps(this.#strip ? [{ x, y, z, power: 1, up }] : [], [], x - 50, 100);
  }

  /** Frees what this turntable put on the graphics card. The models themselves stay. */
  dispose(): void {
    this.#batch.dispose();
    this.#far?.dispose();
    this.#strip?.geometry.dispose();
    this.stage.dispose();
  }
}

/** Moments of the demonstration, in seconds, between which a fixture goes from one end of its movement to the other. */
const MOMENTS = [0, 1, 2, 3, 4];

/**
 * The axis that a model turns around, and a sphere around it, centred on that axis. Machines and scenery turn around
 * the spot they stand on. The pieces of the house share one origin, at the left end of the stage, and most of them are
 * far from it, so a fixture turns around its own middle, and so does a fitting, which has the origin of its machine. Some
 * fixtures travel, such as the splicer. All of the way counts.
 */
function surround(model: Model, animation: Animation | null): { axis: Vector3; sphere: Sphere } {
  if (model.class === 'machine' || model.class === 'scenery') {
    const { min, max } = boundsOf(model);
    return { axis: new Vector3(), sphere: sphereOf(Math.max(-min.x, max.x, -min.z, max.z), min.y, max.y) };
  }
  const rig = new Rig(model.parts, animation);
  const spot = new Vector3();
  const visit = (see: (spot: Vector3) => void) => {
    for (const seconds of animation ? MOMENTS : [0]) {
      rig.pose(new Matrix4(), demoInput(seconds));
      for (const [i, { geometry }] of model.parts.entries()) {
        const corners = geometry.getAttribute('position');
        for (let v = 0; v < corners.count; v++) see(spot.fromBufferAttribute(corners, v).applyMatrix4(rig.poses[i]!));
      }
    }
  };
  const room = new Box3();
  visit((spot) => room.expandByPoint(spot));
  const axis = room.getCenter(new Vector3()).setY(0);
  let reach = 0;
  visit(({ x, z }) => (reach = Math.max(reach, Math.hypot(x - axis.x, z - axis.z))));
  return { axis, sphere: sphereOf(reach, room.min.y, room.max.y) };
}

function sphereOf(reach: number, low: number, high: number): Sphere {
  return new Sphere(new Vector3(0, (low + high) / 2, 0), Math.hypot(reach, (high - low) / 2));
}
