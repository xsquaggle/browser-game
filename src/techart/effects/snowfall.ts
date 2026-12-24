import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { ink } from '../style/ink.ts';
import { EffectPool, chance } from './pool.ts';
import { cutOut, star } from './shapes.ts';

/** A machine that lets it snow. */
export interface SnowSource {
  /** Its place, as the machine stands in it. Snow goes toward the strip, also where the strip hangs. */
  place: Matrix4;
  /** 0 to 1: the share of the flakes that fall. Raise and lower it so that snow starts and stops softly. */
  amount: number;
}

/** The space under the sieve that snow fills, around the middle of the bay, in metres. */
const SIEVE = { x: 1.35, z: 2.55, top: 2.35, bottom: 0.05 };
const FLAKES = 64;
/** Metres per second. Slower than anything else that falls here, which is what makes it snow. */
const SPEED = 1.15;

const at = new Vector3(), size = new Vector3(), turn = new Quaternion(), euler = new Euler(), flake = new Matrix4();

/** Where one flake is at a time, in the machine's own space. Each falls again and again. */
export function flakePose(source: SnowSource, index: number, now: number, out: Matrix4): boolean {
  if (chance(index, 9) >= source.amount) return false;
  const height = SIEVE.top - SIEVE.bottom;
  const fallen = ((now * SPEED * (0.8 + chance(index, 1) * 0.4)) / height + chance(index, 2)) % 1;
  const sway = Math.sin(now * (1.4 + chance(index, 3)) + index) * 0.14;
  at.set((chance(index, 4) * 2 - 1) * SIEVE.x + sway, SIEVE.top - fallen * height, (chance(index, 5) * 2 - 1) * SIEVE.z);
  turn.setFromEuler(euler.set(now * (0.5 + chance(index, 6)) + index, now * 0.8 + index, 0));
  size.setScalar(Math.max(1e-3, Math.min(1, fallen * 8, (1 - fallen) * 14)) * (0.75 + chance(index, 7) * 0.6));
  out.multiplyMatrices(source.place, flake.compose(at, turn, size));
  return true;
}

const matrix = new Matrix4();

/** Paper flakes under every machine that lets it snow. All of them are one draw call. */
export class Snowfall {
  readonly #pool: EffectPool;
  readonly #shape: BufferGeometry;
  readonly #most: number;

  constructor(parent: Object3D, most = 8) {
    this.#most = most;
    this.#shape = ink(cutOut(star(6, 0.095, 0.045), 0.02), 'signal');
    this.#pool = new EffectPool(parent, this.#shape, most * FLAKES);
  }

  /** Unlike the other effects it has no beginning, so it is told on every frame where it snows. */
  update(now: number, sources: readonly SnowSource[]): void {
    this.#pool.begin();
    for (const source of sources.slice(0, this.#most)) {
      for (let i = 0; i < FLAKES; i++) if (flakePose(source, i, now, matrix)) this.#pool.add(matrix);
    }
    this.#pool.end();
  }

  dispose(): void {
    this.#pool.dispose();
    this.#shape.dispose();
  }
}
