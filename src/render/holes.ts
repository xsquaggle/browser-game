import type { Object3D } from 'three';
import { getModel } from '../models/registry.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import { KINDS } from './arrivals.ts';
import type { Arrivals } from './arrivals.ts';
import { LandPool } from './land-pool.ts';
import type { StripPlacement } from './strip-placement.ts';

/**
 * How steeply the land may fall to the back where a hole lies. Beyond that one would see nothing of it from
 * the windows but the rim, as a white line on the crest of the hill.
 */
const TURNED_AWAY = 0.15;

/**
 * The holes that things leave in the land when they fall. Each lies where its thing stood, is as
 * large, and follows the land there. It is never turned: the rim stands up at the back, so that
 * one sees the boards inside from the windows.
 */
export class Holes {
  /** In the order of KINDS. Holes are so simple that far shapes would cost more in draw calls than they save in triangles. */
  readonly #pools: readonly LandPool[];

  constructor(parent: Object3D, placement: StripPlacement) {
    this.#pools = KINDS.map(({ field }) => {
      const id = `torn-${field}`;
      const model = getModel(id);
      if (model.class !== 'scenery') throw new Error(`Model "${id}" lies on the land, so it must be scenery`);
      const [{ geometry, material }] = model.parts;
      return new LandPool(parent, id, geometry, materialFor(material, placement.draped), 'none', true);
    });
  }

  begin(): void {
    for (const pool of this.#pools) pool.begin();
  }

  /** `index` is the number of the strip, and `k` the kind of thing that fell. */
  add(index: number, strip: DeepReadonly<Strip>, slot: number, k: number, arrivals: Arrivals): void {
    const lie = arrivals.lieAt(strip, slot, k);
    if (lie[1] > TURNED_AWAY) return;
    const { along, across, rise, scale } = arrivals.stand(strip, slot, k);
    this.#pools[k]!.add(index, along, strip.path.z + across, { size: scale, rise, lie });
  }

  end(): void {
    for (const pool of this.#pools) pool.end();
  }
}
