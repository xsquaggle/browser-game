/**
 * Cloths that are let down in front of the first sky, and the sandbags that go up as each one comes.
 *
 * A cloth is one mesh that comes down as a whole. Above the slot under the gallery nothing of it is printed, so
 * it needs no room to hang in before. The sandbags of all cloths are one mesh more: its vertices are moved by hand,
 * and only while a cloth is on its way. Two draw calls with one cloth down, and with any number of them.
 */
import { BufferAttribute, Group, Mesh } from 'three';
import type { BufferGeometry, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materialFor } from '../materials.ts';
import { createLetDownMaterial } from '../style/poster-material.ts';

/** The parts of one cloth, as src/models/parts/sky.ts builds them. */
export interface LetDownParts {
  /** Comes down by `flown`. */
  cloth: BufferGeometry;
  /** The ropes over the sandbags, as long as the bags travel. Each ends where its bag is. */
  hauling: BufferGeometry;
  /** The sandbags, where they hang in the end. They go up by `hauled`, behind the cloths. */
  weights: BufferGeometry;
}

export interface LetDownMeasures {
  /** Nothing of a cloth shows above this height, in the measure of the models. */
  slot: number;
  flown: number;
  /** A cloth that has come this far out of the slot hides its own sandbags, which are not drawn before. */
  hides: number;
  hauled: number;
}

interface Tackle {
  /** First vertex and one past the last. */
  hauling: readonly [number, number];
  weights: readonly [number, number];
  /** Where its ropes begin. */
  top: number;
  /** One past its last index in the shared mesh. */
  end: number;
}

const SWAY = 'sway';
/** No cloth hangs lower than this, with 1 as its place. */
const SETTLES = 1.05;

/** A copy that says of every vertex whether it hangs, as the pieces of one mesh all must. */
function withSway(geometry: BufferGeometry): BufferGeometry {
  if (geometry.hasAttribute(SWAY)) return geometry;
  return geometry.clone().setAttribute(SWAY, new BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 4), 4));
}

export class LetDown {
  /** Add this to the scene, and put it where the first sky cloth is. */
  readonly group = new Group();
  readonly #cloths: Mesh[];
  readonly #rigging: Mesh;
  readonly #material: ShaderMaterial;
  readonly #tackle: Tackle[] = [];
  readonly #measures: LetDownMeasures;
  /** Where the tackle hangs when every cloth is down. */
  readonly #rest: { position: Float32Array; sway: Float32Array };
  readonly #down: number[];
  readonly #up: number[];

  constructor(cloths: readonly LetDownParts[], measures: LetDownMeasures) {
    this.#measures = measures;
    this.#material = createLetDownMaterial();
    this.#cloths = cloths.map(({ cloth }) => {
      const mesh = new Mesh(cloth, this.#material);
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    });
    const pieces: BufferGeometry[] = [];
    let vertex = 0;
    let index = 0;
    for (const { hauling, weights } of cloths) {
      const range = (piece: BufferGeometry): [number, number] => {
        pieces.push(withSway(piece));
        index += piece.index!.count;
        return [vertex, (vertex += piece.getAttribute('position').count)];
      };
      hauling.computeBoundingBox();
      this.#tackle.push({ hauling: range(hauling), weights: range(weights), top: hauling.boundingBox!.max.y, end: index });
    }
    const merged = mergeGeometries(pieces);
    if (!merged) throw new Error('The tackle of the cloths does not go into one mesh');
    this.#rest = {
      position: (merged.getAttribute('position').array as Float32Array).slice(),
      sway: (merged.getAttribute(SWAY).array as Float32Array).slice(),
    };
    this.#rigging = new Mesh(merged, materialFor('solid').surface);
    this.#rigging.receiveShadow = true;
    // Its vertices move, and it is in every picture of the shed anyway.
    this.#rigging.frustumCulled = false;
    this.#rigging.visible = false;
    this.group.add(this.#rigging);
    this.#down = cloths.map(() => 1);
    this.#up = cloths.map(() => 1);
    this.set(cloths.map(() => 0));
  }

  /** The draw calls it costs as it is now. */
  get drawCalls(): number {
    return this.#cloths.filter((mesh) => mesh.visible).length + (this.#rigging.visible ? 1 : 0);
  }

  /**
   * How far down each cloth is, from 0, out of sight, to 1, in the order they were given, and how far up its
   * sandbags are: the same, unless `up` says otherwise. A cloth may hang a little lower than 1 while it settles. A later cloth hangs in front of an earlier one. Call it
   * after moving the group, and as often as you like: nothing happens unless a number has changed.
   */
  set(down: readonly number[], up: readonly number[] = down): void {
    const { slot, flown, hides, hauled } = this.#measures;
    this.#material.uniforms['uSlot']!.value = this.group.position.y + slot;
    let moved = false;
    let last = -1;
    for (const [i, mesh] of this.#cloths.entries()) {
      const amount = Math.max(0, Math.min(SETTLES, down[i] ?? 0));
      const raised = Math.max(0, Math.min(1, up[i] ?? 0));
      if (amount * flown >= hides) last = i;
      // A cloth behind one that is down cannot be seen, and need not be drawn.
      mesh.visible = amount > 0 && !((down[i + 1] ?? 0) >= 1);
      mesh.position.y = (1 - amount) * flown;
      this.#down[i] = amount;
      if (raised === this.#up[i]) continue;
      this.#up[i] = raised;
      this.#haul(this.#tackle[i]!, (1 - raised) * hauled);
      moved = true;
    }
    this.#rigging.visible = last >= 0;
    if (last >= 0) this.#rigging.geometry.setDrawRange(0, this.#tackle[last]!.end);
    if (!moved) return;
    this.#rigging.geometry.getAttribute('position').needsUpdate = true;
    this.#rigging.geometry.getAttribute(SWAY).needsUpdate = true;
  }

  /** Hangs the sandbags of one cloth `below` where they belong, and ends their ropes there. */
  #haul({ hauling, weights, top }: Tackle, below: number): void {
    const position = this.#rigging.geometry.getAttribute('position').array as Float32Array;
    const sway = this.#rigging.geometry.getAttribute(SWAY).array as Float32Array;
    const rest = this.#rest;
    for (let i = hauling[0]; i < hauling[1]; i++) position[i * 3 + 1] = Math.max(rest.position[i * 3 + 1]!, top - below);
    for (let i = weights[0]; i < weights[1]; i++) {
      position[i * 3 + 1] = rest.position[i * 3 + 1]! - below;
      // What it swings from goes with it, or the bag would swing on a rope as long as the hall is high.
      sway[i * 4 + 1] = rest.sway[i * 4 + 1]! - below;
    }
  }
}
