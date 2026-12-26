/** How much room something takes on the turntable while it turns and moves, and how far away the camera has to be for it. */
import { Box3, Matrix4, Vector3 } from 'three';
import { getModel } from '../models/registry.ts';
import type { FirstLook } from '../models/types.ts';
import { getAnimation } from '../techart/animation.ts';
import type { Animation, AnimationInput } from '../techart/animation.ts';
import type { Put } from './displays.ts';
import { lookForModel } from './looks.ts';
import { Rig } from './rig.ts';

/** How a model moves, or null. */
export function movesOf(model: string): Animation | null {
  const { animation } = lookForModel(model);
  return animation === null ? null : getAnimation(animation);
}

/** How much of the free part of the picture a model fills. */
export const FILLS = 0.88;
/** The same for a display to which the camera comes as near as it can. */
export const FILLS_NEAR = 0.96;
/** Moments of the demonstration from which one sees how far everything moves, and the seconds between them. `amount` goes up in four. */
const MOMENTS = 14;
const STEP = 0.31;
/** How far around a model the parts beside it still belong in the picture, as a share of its height. */
const NEAR = 0.25;
/** A model is measured in so many slices, one over the other. */
const SLICES = 16;

/** The room that a model takes while it turns. */
export interface Room {
  low: number;
  high: number;
  /** How far anything gets from the axis that it turns around. */
  reach: number;
  /** The same for each slice from `low` to `high`. */
  reaches: readonly number[];
  /** The corners of a box around it, seen from the axis. */
  corners: readonly Vector3[];
  /** What is over the middle of the table, in the model's own space. */
  middleAt: (...one: Parameters<Put>) => Vector3;
}

/** What a table is measured by. */
interface Measured extends Pick<FirstLook, 'follow' | 'beside' | 'without'> {
  /** It turns around the spot that it stands on, and not around its own middle. */
  stands: boolean;
  /** Spots that belong to it, although no model says so. */
  worn: readonly Vector3[];
  /** What lies below this is out of sight. */
  ground?: number;
  /** Seconds after which one has seen everything that moves. */
  lasts?: number;
}

/**
 * Machines and scenery turn around the spot they stand on. The pieces of the house share one origin, at the left end of
 * the stage, and most of them are far from it, so a fixture turns around its own middle, and so does a fitting, which has
 * the origin of its machine. A model may name a part that the table goes along with, and others that do not count.
 */
export function roomFor(show: (seconds: number, put: Put) => void, { follow, beside = [], without = [], stands, worn, ground = -Infinity, lasts }: Measured): Room {
  const rigs = new Map<string, Rig>();
  const pose = (model: string, at: Matrix4, input: AnimationInput) => {
    let rig = rigs.get(model);
    if (!rig) rigs.set(model, (rig = new Rig(getModel(model).parts, movesOf(model))));
    rig.pose(at, input);
    return rig.poses;
  };
  /** Where the part is that the table goes along with. */
  const followed = (model: string, at: Matrix4, input: AnimationInput) =>
    new Vector3().setFromMatrixPosition(pose(model, at, input)[getModel(model).parts.findIndex(({ name }) => name === follow)]!);
  const home = new Vector3();
  if (follow !== undefined) show(0, (...one) => home.copy(followed(...one)));
  const travelled = (...one: Parameters<Put>) => (follow === undefined ? new Vector3() : followed(...one).sub(home));

  const moments = Array.from({ length: Math.ceil(MOMENTS * Math.max(1, (lasts ?? 0) / (MOMENTS * STEP))) }, (_, i) => i * STEP);
  const spot = new Vector3();
  const visit = (see: (spot: Vector3, isBeside: boolean) => void) => {
    // Most of it stands still, and is measured once.
    const seen = new Map<string, Matrix4>();
    for (const seconds of moments) {
      let count = 0;
      show(seconds, (model, at, input) => {
        const gone = travelled(model, at, input).negate();
        const poses = pose(model, at, input);
        for (const [i, { name, geometry }] of getModel(model).parts.entries()) {
          const key = `${count} ${model} ${name}`;
          const place = poses[i]!.clone().premultiply(new Matrix4().setPosition(gone));
          if (without.includes(name) || seen.get(key)?.equals(place)) continue;
          seen.set(key, place);
          const isBeside = beside.includes(name) || beside.includes(model);
          const corners = geometry.getAttribute('position');
          for (let v = 0; v < corners.count; v++) see(spot.fromBufferAttribute(corners, v).applyMatrix4(place), isBeside);
        }
        count += 1;
      });
    }
    for (const corner of worn) see(spot.copy(corner), false);
  };
  const box = new Box3();
  visit((at, isBeside) => isBeside || box.expandByPoint(at));
  box.min.y = Math.max(box.min.y, ground);
  const axis = stands ? new Vector3() : box.getCenter(new Vector3()).setY(0);
  // What stands close to the rest is seen with it, such as the table under the roll, but not the column under that.
  const near = beside.length ? box.clone().expandByScalar((box.max.y - box.min.y) * NEAR) : box;
  if (beside.length) visit((at, isBeside) => isBeside && near.containsPoint(at) && box.expandByPoint(at));
  const [low, high] = [box.min.y, box.max.y];
  const reaches = Array<number>(SLICES).fill(0);
  visit((at) => {
    if (!box.containsPoint(at)) return;
    const slice = Math.min(SLICES - 1, Math.floor(((at.y - low) / (high - low || 1)) * SLICES));
    reaches[slice] = Math.max(reaches[slice]!, Math.hypot(at.x - axis.x, at.z - axis.z));
  });
  const corners = [box.min.x, box.max.x].flatMap((x) => [low, high].flatMap((y) => [box.min.z, box.max.z].map((z) => new Vector3(x, y, z).sub(axis))));
  return { low, high, reach: Math.max(...reaches), reaches, corners, middleAt: (...one) => travelled(...one).add(axis) };
}

/** The same for one way of turning it. `turned` is the angle from the camera's direction to the front of the model. */
export function distanceNow({ low, high, corners }: Room, turned: number, down: number, up: number, across: number): number {
  let distance = 0;
  for (const { x, y, z } of corners) {
    const near = z * Math.cos(turned) - x * Math.sin(turned), side = x * Math.cos(turned) + z * Math.sin(turned);
    const rise = y - (low + high) / 2;
    const towards = near * Math.cos(down) + rise * Math.sin(down);
    distance = Math.max(distance, towards + Math.abs(rise * Math.cos(down) - near * Math.sin(down)) / up, towards + Math.abs(side) / across);
  }
  return distance;
}

/**
 * How far away the camera has to be to see all of a model, whichever way it is turned. `down` is the angle from which it
 * looks, and `up` and `across` are the tangents of half the angles that it sees.
 */
export function distanceTo({ low, high, reaches }: Room, down: number, up: number, across: number): number {
  const [cos, sin] = [Math.cos(down), Math.sin(down)];
  let distance = 0;
  for (const [i, reach] of reaches.entries()) {
    for (const slice of [i, i + 1]) {
      const y = (high - low) * (slice / SLICES - 0.5);
      for (let angle = 0; angle <= Math.PI; angle += Math.PI / 12) {
        const [near, side] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
        const towards = near * cos + y * sin;
        distance = Math.max(distance, towards + Math.abs(y * cos - near * sin) / up, towards + side / across);
      }
    }
  }
  return distance;
}
