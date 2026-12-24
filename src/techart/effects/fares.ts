import { CylinderGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { crisp } from './shapes.ts';
import { ink, join } from '../style/ink.ts';
import { EffectPool, Ring, chance } from './pool.ts';

/** One payment: coins hop out of the carriage and drop into whatever collects them. */
export interface Fare {
  /** The middle of where the coins come from. */
  from: Vector3;
  /** How far left and right of it they start, in metres. */
  spread: number;
  to: Vector3;
  /** Eight at most. More than that is a blur, so a large fare is a full eight. */
  coins: number;
  at: number;
}

export const MOST_COINS = 8;
/** Seconds between two coins, and how long each is in the air. */
const EVERY = 0.075;
const FLIGHT = 0.62;
/** How far above the higher end a coin rises. */
const HOP = 0.7;

/** Seconds from the first coin to the last one landing. A sound for each can be timed with `coinLands`. */
export const fareLasts = (coins: number): number => coinLands(Math.min(coins, MOST_COINS) - 1);
/** Seconds after the start at which this coin lands, counted from 0. */
export const coinLands = (coin: number): number => coin * EVERY + FLIGHT;

const at = new Vector3(), size = new Vector3(), turn = new Quaternion(), euler = new Euler();

/** Where one coin is, `t` seconds after the first one left. False when it is not in the air. */
export function coinPose(fare: Fare, coin: number, t: number, out: Matrix4): boolean {
  const u = (t - coin * EVERY) / FLIGHT;
  if (coin >= Math.min(fare.coins, MOST_COINS) || u < 0 || u >= 1) return false;
  const seed = fare.at * 3 + coin;
  const start = fare.from.x + (chance(seed, 1) - 0.5) * 2 * fare.spread;
  const top = Math.max(fare.from.y, fare.to.y) + HOP * (0.8 + chance(seed, 2) * 0.4);
  // Up to the top and down again under one gravity, whatever the two heights are.
  const rise = Math.sqrt(top - fare.from.y), drop = Math.sqrt(top - fare.to.y);
  const turns = u * (rise + drop) - rise;
  at.set(start + (fare.to.x - start) * u, top - turns * turns, fare.from.z + (fare.to.z - fare.from.z) * u);
  turn.setFromEuler(euler.set(0.5 + u * 9 + chance(seed, 3) * 3, chance(seed, 4) * 3, 0));
  // Pops out of nothing, and is gone as it drops in.
  size.setScalar(Math.max(1e-3, Math.min(1, u * 9, (1 - u) * 14)));
  out.compose(at, turn, size);
  return true;
}

/** Fat and larger than life, so that it can be seen from across the shed. */
export function coinShape(): BufferGeometry {
  return join(
    ink(crisp(new CylinderGeometry(0.15, 0.15, 0.05, 20)), 'brass'),
    ink(crisp(new CylinderGeometry(0.105, 0.105, 0.064, 20)), 'glow'),
  );
}

const matrix = new Matrix4();

export class Fares {
  readonly #fares: Ring<Fare>;
  readonly #pool: EffectPool;
  readonly #shape = coinShape();

  constructor(parent: Object3D, size = 12) {
    this.#fares = new Ring(size);
    this.#pool = new EffectPool(parent, this.#shape, size * MOST_COINS);
  }

  add(fare: Fare): void {
    this.#fares.push({ ...fare, from: fare.from.clone(), to: fare.to.clone() });
  }

  update(now: number): void {
    this.#pool.begin();
    for (const fare of this.#fares) {
      for (let coin = 0; coin < MOST_COINS; coin++) if (coinPose(fare, coin, now - fare.at, matrix)) this.#pool.add(matrix);
    }
    this.#pool.end();
  }

  clear(): void {
    this.#fares.clear();
  }

  dispose(): void {
    this.#pool.dispose();
    this.#shape.dispose();
  }
}
