import { InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { MACHINE_SPACE } from '../models/measures.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import { baysOf } from './bays.ts';
import type { Builder, Preview } from './builder.ts';
import { demoInput } from './demo.ts';
import { lookOf } from './looks.ts';
import { ModelBatch } from './model-batch.ts';

/** How fast the preview glides from bay to bay, per second. */
const GLIDE = 18;
/** Metres that the machine in hand floats over the land. */
const FLOAT = 0.35;
const MAX_BAYS = 256;

/** PLACEHOLDER materials, until the style has one for this. */
const ghosts = {
  fits: new MeshBasicMaterial({ color: '#f4f0e0', transparent: true, opacity: 0.55, depthWrite: false }),
  refused: new MeshBasicMaterial({ color: '#d4482f', transparent: true, opacity: 0.4, depthWrite: false }),
};
const plates = new MeshBasicMaterial({ color: '#f4f0e0', transparent: true, opacity: 0.7 });

/** Shows the machine in hand where it would stand, and marks every bay that would take it. */
export class PlacementPreview {
  readonly #parent: Object3D;
  readonly #batches = new Map<string, { fits: ModelBatch; refused: ModelBatch }>();
  readonly #marks: InstancedMesh;
  readonly #at = new Matrix4();
  #shown: { kind: string } | null = null;
  #seconds = 0;

  constructor(parent: Object3D) {
    this.#parent = parent;
    // A plate at the foot of the bay, on the side of the audience.
    const plate = new PlaneGeometry(MACHINE_SPACE.x * 2 - 0.5, 0.35).translate(0, -0.35, 3.2);
    this.#marks = new InstancedMesh(plate, plates, MAX_BAYS);
    this.#marks.frustumCulled = false;
    parent.add(this.#marks);
  }

  sync(state: ReadonlyState, builder: Builder, seconds: number): void {
    this.#seconds += seconds;
    for (const { fits, refused } of this.#batches.values()) {
      fits.begin();
      refused.begin();
    }
    const { preview } = builder;
    if (preview) this.#place(preview, seconds);
    else this.#shown = null;
    for (const { fits, refused } of this.#batches.values()) {
      fits.end();
      refused.end();
    }
    this.#mark(state, builder);
  }

  #place({ kind, bay, fits }: Preview, seconds: number): void {
    const goal = bay.matrix.clone().multiply(new Matrix4().makeTranslation(0, fits ? FLOAT : FLOAT * 2, 0));
    // Glides from one bay to the next, turning over on the way to a hanging one.
    if (this.#shown?.kind !== kind) this.#at.copy(goal);
    else blend(this.#at, goal, 1 - Math.exp(-GLIDE * seconds));
    this.#shown = { kind };
    const batches = this.#batchesFor(kind);
    // Runs slowly, to show what it does.
    (fits ? batches.fits : batches.refused).add(this.#at, demoInput(this.#seconds / 3));
  }

  #mark(state: ReadonlyState, builder: Builder): void {
    let count = 0;
    if (builder.status.tool !== 'hand') {
      for (const strip of state.strips) {
        for (const bay of baysOf(strip)) {
          if (count < MAX_BAYS && builder.wouldFit(bay)) this.#marks.setMatrixAt(count++, bay.matrix);
        }
      }
    }
    this.#marks.count = count;
    this.#marks.visible = count > 0;
    this.#marks.instanceMatrix.needsUpdate = true;
  }

  #batchesFor(kind: string): { fits: ModelBatch; refused: ModelBatch } {
    let batches = this.#batches.get(kind);
    if (!batches) {
      const { model, animation } = lookOf(kind);
      const moves = animation === null ? null : getAnimation(animation);
      batches = {
        fits: new ModelBatch(this.#parent, model, moves, ghosts.fits),
        refused: new ModelBatch(this.#parent, model, moves, ghosts.refused),
      };
      this.#batches.set(kind, batches);
      batches.fits.begin();
      batches.refused.begin();
    }
    return batches;
  }
}

const from = { position: new Vector3(), turn: new Quaternion(), scale: new Vector3() };
const to = { position: new Vector3(), turn: new Quaternion(), scale: new Vector3() };

function blend(at: Matrix4, goal: Matrix4, share: number): void {
  at.decompose(from.position, from.turn, from.scale);
  goal.decompose(to.position, to.turn, to.scale);
  at.compose(from.position.lerp(to.position, share), from.turn.slerp(to.turn, share), from.scale.set(1, 1, 1));
}
