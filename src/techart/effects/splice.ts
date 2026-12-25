import { BoxGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { ink, join } from '../style/ink.ts';
import { EffectPool, chance } from './pool.ts';
import { crisp, cutOut, star } from './shapes.ts';

/** Across the strip, from the edge towards the audience to the far one. */
export const STITCHES = 9;
const WIDTH = 5.4;
/** Seconds after the ends meet. */
const FLASH = 0.34;
const FIRST_STITCH = 0.3;
const EVERY = 0.085;
const SCRAPS = 42;
const SCRAPS_FLY = 1.9;

/** Seconds until the last stitch is in and the last scrap is down. The stitches stay. */
export const SPLICE_LASTS = Math.max(SCRAPS_FLY, FIRST_STITCH + STITCHES * EVERY + 0.3);
/** Seconds after the ends meet at which this stitch goes in, counted from 0. For the sound of it. */
export const stitchLands = (stitch: number): number => FIRST_STITCH + stitch * EVERY;

const at = new Vector3(), size = new Vector3(), turn = new Quaternion(), euler = new Euler(), local = new Matrix4();

/** Paper torn off by the blow, thrown up and fluttering down. */
export function scrapPose(index: number, t: number, out: Matrix4): boolean {
  if (t < 0 || t >= SCRAPS_FLY) return false;
  const out_ = (chance(index, 1) * 2 - 1) * 2.6, up = 5 + chance(index, 2) * 4.5;
  const life = 1.1 + chance(index, 3) * 0.8;
  if (t >= life) return false;
  // Shot up, then slowed by the air until it only sinks.
  const slowed = (1 - Math.exp(-3.2 * t)) / 3.2;
  at.set(out_ * slowed * 2.6 + Math.sin(t * 7 + index) * 0.12, Math.max(0.05, up * slowed * 1.5 - 1.5 * t * t), (chance(index, 4) * 2 - 1) * WIDTH * 0.5);
  turn.setFromEuler(euler.set(t * (6 + chance(index, 5) * 6) + index, t * 4 + index, index));
  size.setScalar(Math.max(1e-3, Math.min(1, t * 18, (life - t) * 6)) * (0.7 + chance(index, 6) * 0.7));
  out.compose(at, turn, size);
  return true;
}

/** A stitch drops in, squashes and stays. */
export function stitchPose(index: number, t: number, out: Matrix4): boolean {
  // At rest long before this, and a strip that was closed for ever ago has no end to its time.
  const u = Math.min(9, t - stitchLands(index));
  if (u < -0.12) return false;
  const above = u < 0 ? (-u / 0.12) * 1.3 : 0;
  const tall = u < 0 ? 1.25 : 1 - 0.5 * Math.exp(-10 * u) * Math.cos(22 * u);
  at.set(0, above, WIDTH * (0.5 - index / (STITCHES - 1)));
  out.compose(at, turn.identity(), size.set(2 - tall, tall, 1));
  return true;
}

const matrix = new Matrix4();

/**
 * The two ends of the strip become one: a flash of blank paper, scraps in the air, and red stitches
 * that run away from the audience one by one. The stitches stay for good, as the place where the
 * strip was closed.
 */
export class Splice {
  readonly #shapes: BufferGeometry[];
  readonly #flash: EffectPool;
  readonly #scraps: EffectPool;
  readonly #stitches: EffectPool;
  #seam: { place: Matrix4; at: number } | null = null;

  constructor(parent: Object3D) {
    const flash = ink(cutOut(star(14, 3.4, 1.9), 0.02), 'signal');
    const scrap = ink(cutOut([[-0.17, -0.1], [0.15, -0.12], [0.19, 0.09], [-0.12, 0.12]], 0.02), 'signal');
    const staple = join(
      ink(crisp(new BoxGeometry(0.95, 0.09, 0.2).translate(0, 0.06, 0)), 'vermilion'),
      ...[-0.44, 0.44].map((x) => ink(crisp(new BoxGeometry(0.1, 0.34, 0.2).translate(x, -0.08, 0)), 'vermilion')),
    );
    this.#shapes = [flash, scrap, staple];
    this.#flash = new EffectPool(parent, flash, 1);
    this.#scraps = new EffectPool(parent, scrap, SCRAPS);
    this.#stitches = new EffectPool(parent, staple, STITCHES);
  }

  /**
   * `place` is the middle of the seam on the strip: x along it, y away from it. It is read on every
   * frame and not copied, so move it with the strip. For a strip that was closed long ago, as
   * after loading a save, pass -Infinity and only the stitches are there.
   */
  close(place: Matrix4, at: number): void {
    this.#seam = { place, at };
  }

  clear(): void {
    this.#seam = null;
  }

  update(now: number): void {
    for (const pool of [this.#flash, this.#scraps, this.#stitches]) pool.begin();
    if (this.#seam) {
      const { place, at: start } = this.#seam;
      const t = now - start;
      if (t >= 0 && t < FLASH) {
        // Full size at once, then it shrinks away: the opposite of an explosion, and so of smoke.
        const u = t / FLASH;
        local.compose(at.set(0, 0.6, 2.9), turn.setFromEuler(euler.set(0, 0, u * 0.35)), size.set(1, 1, 1).multiplyScalar(Math.min(1, t * 30) * (1 - u * u * u)));
        this.#flash.add(matrix.multiplyMatrices(place, local));
      }
      for (let i = 0; i < SCRAPS; i++) if (scrapPose(i, t, local)) this.#scraps.add(matrix.multiplyMatrices(place, local));
      for (let i = 0; i < STITCHES; i++) if (stitchPose(i, t, local)) this.#stitches.add(matrix.multiplyMatrices(place, local));
    }
    for (const pool of [this.#flash, this.#scraps, this.#stitches]) pool.end();
  }

  dispose(): void {
    for (const pool of [this.#flash, this.#scraps, this.#stitches]) pool.dispose();
    for (const shape of this.#shapes) shape.dispose();
  }
}
