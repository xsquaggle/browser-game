import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { block, ink } from '../models/kit.ts';
import { MACHINE_SPACE, RAIL } from '../models/measures.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import type { Bay } from './bays.ts';
import { Builder } from './builder.ts';
import type { Preview } from './builder.ts';
import { demoInput } from './demo.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { lookOf } from './looks.ts';
import { ModelBatch } from './model-batch.ts';

/** How fast the preview glides from bay to bay, per second. */
const GLIDE = 18;
/** Metres that the machine in hand floats over the land. */
const FLOAT = 0.35;

/** The ghost material is cream where the machine fits and vermilion where it does not. */
const FITS: InstanceLook = { ...PLAIN_LOOK, highlight: 1 };
const REFUSED: InstanceLook = PLAIN_LOOK;

/** Shows the machine in hand where it would stand, and marks every bay that would take it. */
export class PlacementPreview {
  readonly #parent: Object3D;
  readonly #batches = new Map<string, ModelBatch>();
  readonly #marks: InstancePool;
  readonly #at = new Matrix4();
  #shown: { kind: string } | null = null;
  #seconds = 0;

  constructor(parent: Object3D) {
    this.#parent = parent;
    // A bright line along the rail at the front of the bay.
    const mark = block(MACHINE_SPACE.x * 2 - 0.6, 0.14, 0.14, { bevel: 0.03 }).translate(0, RAIL.foot, RAIL.z + 0.3);
    this.#marks = new InstancePool(parent, ink(mark, 'signal'), materialFor('solid').surface, false);
    this.#marks.name = 'preview';
  }

  /** Makes one ghost, since all of them share a shader. */
  prepare(): void {
    this.#batchFor(Builder.kinds()[0]!).end();
  }

  /**
   * `calling` is the only bay that gets a mark, if there is one. `held` means that the crane holds
   * the machine itself over the bay, so its ghost would be in the way.
   */
  sync(state: ReadonlyState, builder: Builder, seconds: number, { calling, held }: { calling: Bay | null; held: boolean }): void {
    this.#seconds += seconds;
    for (const batch of this.#batches.values()) batch.begin();
    const { preview } = builder;
    if (preview && !(held && preview.fits)) this.#place(preview, seconds);
    else this.#shown = null;
    for (const batch of this.#batches.values()) batch.end();
    this.#mark(state, builder, calling);
  }

  #place({ kind, bay, fits }: Preview, seconds: number): void {
    const goal = bay.matrix.clone().multiply(new Matrix4().makeTranslation(0, fits ? FLOAT : FLOAT * 2, 0));
    // Glides from one bay to the next, turning over on the way to a hanging one.
    if (this.#shown?.kind !== kind) this.#at.copy(goal);
    else blend(this.#at, goal, 1 - Math.exp(-GLIDE * seconds));
    this.#shown = { kind };
    // Runs slowly, to show what it does.
    this.#batchFor(kind).add(this.#at, demoInput(this.#seconds / 3), fits ? FITS : REFUSED);
  }

  #mark(state: ReadonlyState, builder: Builder, calling: Bay | null): void {
    this.#marks.begin();
    if (builder.status.tool !== 'hand') {
      const free = builder.free(state);
      for (const bay of calling ? free.filter(({ strip, run, bay }) => strip === calling.strip && run === calling.run && bay === calling.bay) : free) this.#marks.add(bay.matrix);
    }
    this.#marks.end();
  }

  #batchFor(kind: string): ModelBatch {
    let batch = this.#batches.get(kind);
    if (!batch) {
      const { model, animation } = lookOf(kind);
      batch = new ModelBatch(this.#parent, model, animation === null ? null : getAnimation(animation), materialFor('ghost').surface);
      this.#batches.set(kind, batch);
      batch.begin();
    }
    return batch;
  }
}

const from = { position: new Vector3(), turn: new Quaternion(), scale: new Vector3() };
const to = { position: new Vector3(), turn: new Quaternion(), scale: new Vector3() };

function blend(at: Matrix4, goal: Matrix4, share: number): void {
  at.decompose(from.position, from.turn, from.scale);
  goal.decompose(to.position, to.turn, to.scale);
  at.compose(from.position.lerp(to.position, share), from.turn.slerp(to.turn, share), from.scale.set(1, 1, 1));
}
