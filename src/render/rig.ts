import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { restMatrix } from '../models/bounds.ts';
import type { ModelPart } from '../models/types.ts';
import type { Animation, AnimationInput, PartPose } from '../techart/animation.ts';

interface Joint {
  /** Rest pose relative to the parent part. */
  rest: Matrix4;
  parent: Joint | null;
  animate: Animation[string] | null;
  /** Pose of the current copy in world space. Children read it. */
  world: Matrix4;
}

// Scratch values. Nothing below allocates per copy.
const pose: PartPose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3() };
const turn = new Quaternion();
const local = new Matrix4();

/** Works out where the parts of a model are, for one copy after another. */
export class Rig {
  /** Where each part of the last copy is in the world, in the order of the parts. */
  readonly poses: readonly Matrix4[];
  readonly #joints: readonly Joint[];
  readonly #byName: ReadonlyMap<string, Joint>;

  /** With a `carrier`, parts may hang from its parts too. Pose the carrier first. */
  constructor(parts: readonly ModelPart[], animation: Animation | null, carrier: Rig | null = null) {
    const byName = new Map(carrier ? carrier.#byName : []);
    this.#joints = parts.map((part) => {
      const joint: Joint = {
        rest: restMatrix(part),
        parent: part.parent === undefined ? null : (byName.get(part.parent) ?? null),
        animate: animation?.[part.name] ?? null,
        world: new Matrix4(),
      };
      byName.set(part.name, joint);
      return joint;
    });
    this.#byName = byName;
    this.poses = this.#joints.map(({ world }) => world);
    for (const name of Object.keys(animation ?? {})) {
      if (!byName.has(name)) throw new Error(`Animation moves "${name}", which its model lacks`);
    }
  }

  pose(world: Matrix4, input: AnimationInput): void {
    for (const joint of this.#joints) {
      joint.world.multiplyMatrices(joint.parent?.world ?? world, joint.rest);
      if (!joint.animate) continue;
      pose.position.set(0, 0, 0);
      pose.rotation.set(0, 0, 0);
      pose.scale.set(1, 1, 1);
      joint.animate(pose, input);
      joint.world.multiply(local.compose(pose.position, turn.setFromEuler(pose.rotation), pose.scale));
    }
  }
}
