import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { EffectPool, Ring, chance } from './pool.ts';

/** What a thing lands on. The simulation decides, this only shows it. */
export type Landing = 'land' | 'boards' | 'net' | 'pit';

export interface Fall {
  /** The model that falls, standing on y = 0. */
  geometry: BufferGeometry;
  /** Where it hung, feet to the strip. */
  from: Matrix4;
  /** Where it comes down, as it would stand there. For the pit, a place below the floor. */
  to: Matrix4;
  onto: Landing;
  /** The game time in seconds at which it lets go. */
  at: number;
  /** What it lands on moves this fast, in metres per second along x. */
  drift?: number;
  /** Any number. Things with the same one fall the same way. */
  seed?: number;
  /** For what is thrown off land that lies upright, towards the audience: the z at which it is clear of everything below. */
  over?: number;
}

/** It loses its footing first. Long enough to see which one it is. */
export const SLIP = 0.32;
/** Heavier than the world outside, because these are toys. */
const GRAVITY = 17;
/** How long the landing plays, after which the thing is gone or drawn by whoever owns it. */
const LANDING: Record<Landing, number> = { land: 0.55, boards: 1.9, net: 1.25, pit: 0 };
/** Things lie on the boards until here, and then go. */
const LIES = 1.6;

/**
 * A throw: how fast it goes up, and in how many seconds it is clear. It comes in under the works this many metres above
 * the net, which hangs further than that below the last run.
 */
const THROW = { up: 5.6, clear: 0.8, in: 3.1 };
/** Seconds in which it is flattened by what hits it, and gets its shape back. */
const HIT = 0.3;

/** Seconds from letting go to touching down. */
export function fallTime(from: Matrix4, to: Matrix4, over?: number): number {
  const height = Math.max(0, from.elements[13]! - to.elements[13]!);
  if (over !== undefined) return (THROW.up + Math.sqrt(THROW.up ** 2 + 2 * GRAVITY * height)) / GRAVITY;
  return SLIP + Math.sqrt((2 * height) / GRAVITY);
}

/** Seconds from letting go to the end of the effect. */
export function fallLasts(fall: Pick<Fall, 'from' | 'to' | 'onto' | 'over'>): number {
  return fallTime(fall.from, fall.to, fall.over) + LANDING[fall.onto];
}

const p0 = new Vector3(), p1 = new Vector3(), s0 = new Vector3(), s1 = new Vector3();
const q0 = new Quaternion(), q1 = new Quaternion(), tip = new Quaternion();
const axis = new Vector3(), arm = new Vector3(), up = new Vector3();
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Where a falling thing is, `t` seconds after it let go. Follows from its arguments alone,
 * so a game that jumps in time needs no special case. Returns false when there is nothing to draw.
 */
export function fallPose(fall: Fall, t: number, out: Matrix4): boolean {
  const lands = fallTime(fall.from, fall.to, fall.over);
  if (t < 0 || t >= lands + LANDING[fall.onto]) return false;
  const seed = fall.seed ?? 0;
  fall.from.decompose(p0, q0, s0);
  fall.to.decompose(p1, q1, s1);

  // It tips over an axis that lies flat, so that it is seen turning and not spinning.
  const heading = (chance(seed, 1) - 0.5) * 1.6;
  axis.set(Math.sin(heading), 0, Math.cos(heading));
  const side = chance(seed, 2) < 0.5 ? -1 : 1;
  const lies = fall.onto === 'boards' || fall.onto === 'net';
  // It goes on turning the way it tipped, so from hanging it comes down on its other side.
  if (lies) q1.premultiply(tip.setFromAxisAngle(axis, side * -1.45));

  /** Lying down, its side is lower than its middle was. */
  const box = fall.geometry.boundingBox ?? (fall.geometry.computeBoundingBox(), fall.geometry.boundingBox!);
  const lift = lies ? Math.min(-box.min.x, box.max.x, -box.min.z, box.max.z) * s1.x * 0.8 : 0;

  if (fall.over !== undefined) {
    // It tumbles head first towards the audience, as many times as there is time for, and ends on its face.
    axis.set(Math.cos(heading * 0.4), 0, Math.sin(heading * 0.4));
    const turns = Math.PI * (2 * Math.max(0, Math.round(lands / 0.95 - 0.25)) + (lies ? 0.46 : 0));
    q1.copy(q0).premultiply(tip.setFromAxisAngle(axis, turns));
    if (t < lands) {
      const u = t / lands;
      const hit = 0.45 * Math.max(0, 1 - t / HIT) ** 2 * Math.cos((t / HIT) * 9);
      // It turns around its own middle, which is what flies.
      const middle = (box.min.y + box.max.y) / 2;
      const [low, high] = [arm.set(0, middle * s1.y, 0).applyQuaternion(q1).add(p1), up.set(0, middle * s0.y, 0).applyQuaternion(q0).add(p0)];
      low.y += lift;
      const y = high.y + (low.y - high.y) * u ** 2 + THROW.up * t * (1 - u);
      const clear = high.z + (fall.over - high.z) * (1 - (1 - Math.min(1, t / THROW.clear)) ** 2);
      const under = Math.max(0, Math.min(1, (y - low.y) / THROW.in)) ** 0.6;
      const [x, z] = [high.x + (low.x - high.x) * u, low.z + (clear - low.z) * under];
      s0.lerp(s1, u);
      q0.premultiply(tip.setFromAxisAngle(axis, turns * u));
      p0.set(0, -middle * s0.y, 0).applyQuaternion(q0).add(arm.set(x, y, z));
      out.compose(p0, q0, s0.set(s0.x * (1 - hit), s0.y * (1 + hit), s0.z));
      return true;
    }
  } else if (t < SLIP) {
    const slip = t / SLIP;
    q0.premultiply(tip.setFromAxisAngle(axis, side * (0.12 * Math.sin(slip * 12) * (1 - slip) + 0.4 * slip * slip)));
    p0.y -= 0.12 * slip * slip;
    out.compose(p0, q0, s0);
    return true;
  }
  q0.premultiply(tip.setFromAxisAngle(axis, side * 0.4));

  if (t < lands) {
    const air = lands - SLIP, u = (t - SLIP) / air;
    out.compose(
      p0.set(p0.x + (p1.x - p0.x) * u, p0.y + (p1.y + lift - p0.y) * u * u, p0.z + (p1.z - p0.z) * u),
      // Tips slowly at first, and is the right way round shortly before it arrives.
      q0.slerp(q1, smooth(Math.min(1, u * 1.12))),
      s1,
    );
    return true;
  }

  const u = t - lands;
  p1.x += (fall.drift ?? 0) * u;
  p1.y += lift;
  if (fall.onto === 'land') {
    // Lands on its feet, squashed, and springs up.
    const tall = 1 - 0.42 * Math.exp(-7 * u) * Math.cos(19 * u);
    s1.set(s1.x / Math.sqrt(tall), s1.y * tall, s1.z / Math.sqrt(tall));
  } else if (fall.onto === 'net') {
    p1.y -= 0.6 * Math.exp(-3.4 * u) * Math.sin(9.5 * u);
  } else {
    // One hop on the boards, then it lies there long enough to be missed, and goes.
    const hop = u / 0.34;
    if (hop < 1) p1.y += 4 * 0.38 * hop * (1 - hop);
    const left = Math.min(1, (LANDING.boards - u) / (LANDING.boards - LIES));
    s1.multiplyScalar(Math.max(1e-3, left));
  }
  out.compose(p1, q1, s1);
  return true;
}

const matrix = new Matrix4();

/** Trees, houses and sheep that lose hold of the land. One draw call for each model that falls. */
export class Falling {
  readonly #parent: Object3D;
  readonly #falls: Ring<Fall>;
  readonly #size: number;
  readonly #pools = new Map<BufferGeometry, EffectPool>();

  constructor(parent: Object3D, size = 48) {
    this.#parent = parent;
    this.#size = size;
    this.#falls = new Ring(size);
  }

  /** The matrices are copied, so the caller may reuse its own. */
  add(fall: Fall): void {
    if (!this.#pools.has(fall.geometry)) this.#pools.set(fall.geometry, new EffectPool(this.#parent, fall.geometry, this.#size, true));
    this.#falls.push({ ...fall, from: fall.from.clone(), to: fall.to.clone() });
  }

  update(now: number): void {
    for (const pool of this.#pools.values()) pool.begin();
    for (const fall of this.#falls) if (fallPose(fall, now - fall.at, matrix)) this.#pools.get(fall.geometry)!.add(matrix);
    for (const pool of this.#pools.values()) pool.end();
  }

  clear(): void {
    this.#falls.clear();
  }

  dispose(): void {
    for (const pool of this.#pools.values()) pool.dispose();
    this.#pools.clear();
    this.clear();
  }
}
