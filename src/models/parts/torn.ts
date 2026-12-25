/**
 * What stays behind where something fell off the land. The land is paper on boards, so a thing
 * that goes takes the paper with it, and through a hole with a ragged rim one sees the boards of
 * the strip. The hole is as big as the foot of what is missing.
 *
 * The rim lies flat in front and stands up at the back: whoever sits in the carriage looks down so
 * little that a rim of one height would hide the boards behind it. So never turn a hole round.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { ink, join } from '../kit.ts';
import { cut, fan } from './cutting.ts';
import type { Detail } from './relief.ts';

type Corner = readonly [x: number, z: number];

export interface Tear {
  /** The hole seen from above, against the clock and without dents. */
  outline: readonly Corner[];
  /** Where a gap between two boards crosses it, along the strip. */
  gaps: readonly number[];
  /** How far each flap of the rim reaches outwards, in metres, beginning at the first corner. */
  flaps: readonly number[];
  /** Height of the rim over the ground at the back, in metres. */
  rim: number;
}

/** Heights over flat ground. The boards lie a little above it, because nothing can be cut out of the land. */
const BOARDS = 0.012;
const FRONT = 0.018;
/** So much of the wall at the back is wood, for those who see nothing else of the boards. */
const WOOD = 0.045;
const GAP = 0.06;
/** The rim goes this far into the ground, so that no light comes in under it where the ground is not flat. */
const SUNK = 0.12;
/** Where the shadow of the rim falls, for each metre of the hole. Sun and moon both stand to the left. */
const SHADOW = new Vector3(0.09, 0, -0.03);
/** A rim lower than this has no wood, and is nothing but its flaps from far away. */
const LOW = 0.05;

const flat = (corners: readonly Vector3[], y: number) => corners.map((p) => p.clone().setY(y));

/** Every corner has the same normal, straight up, and so a face has one tone from end to end. */
function paint(positions: readonly number[], name: 'paper' | 'timber' | 'plum', tone: number): BufferGeometry[] {
  if (positions.length === 0) return [];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  return [ink(geometry, name, { tone })];
}

export function tear({ outline, gaps, flaps, rim }: Tear, detail: Detail): BufferGeometry {
  const near = detail === 'near';
  const hole = outline.map(([x, z]) => new Vector3(x, BOARDS, z));
  const middle = hole.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(hole.length);
  const [behind, before] = [Math.min(...hole.map((p) => p.z)), Math.max(...hole.map((p) => p.z))];
  const shade = SHADOW.clone().multiplyScalar(before - behind);
  /** 0 at the front of the hole and 1 at the back. */
  const depth = (p: Vector3) => (before - p.z) / (before - behind);

  const boards: number[] = [];
  const dark: number[] = [];
  let from = -Infinity;
  for (const gap of [...gaps, Infinity]) {
    boards.push(...fan(cut(cut(hole, 'x', Math.max(from, -9), 1), 'x', Math.min(gap - GAP / 2, 9), -1)));
    from = gap + GAP / 2;
    if (gap < Infinity) dark.push(...fan(cut(cut(hole, 'x', gap - GAP / 2, 1), 'x', from, -1)));
  }

  const edge = flaps.map((_, i) => {
    const along = (i / flaps.length) * hole.length;
    const corner = Math.floor(along);
    return hole[corner]!.clone().lerp(hole[(corner + 1) % hole.length]!, along % 1);
  });
  const outwards = (p: Vector3) => p.clone().sub(middle).setY(0).normalize();
  const top = edge.map((p) => {
    const height = FRONT + (rim - FRONT) * Math.max(0, depth(p) * 1.3 - 0.3);
    return p.clone().addScaledVector(outwards(p), height * 0.5).setY(height);
  });

  const wood: number[] = [];
  const upright: number[] = [];
  const folded: number[] = [];
  const back: number[] = [];
  const shadow: number[] = [];
  for (const [i, reach] of flaps.entries()) {
    const next = (i + 1) % flaps.length;
    const [a, b, c, d] = [edge[i]!, edge[next]!, top[i]!, top[next]!];
    if (near || rim > LOW) {
      const from = rim > LOW ? WOOD : BOARDS;
      wood.push(...fan(cut([a, c, d, b], 'y', from, -1)));
      upright.push(...fan(cut([a, c, d, b], 'y', from, 1)));
    }
    // Torn along the grain of the paper, so all flaps lean one way. Those at the back curl up.
    const tip = (t: number, far: number) => {
      const root = c.clone().lerp(d, t);
      return root.addScaledVector(outwards(root), reach * far).setY(root.y + reach * far * (0.3 * depth(root) - 0.04));
    };
    const flap = [c, tip(0.5, 1), tip(0.85, 0.8), d];
    folded.push(...fan(flap));
    if (!near) continue;
    back.push(...fan(flap.toReversed()), ...fan([a, b, d, c]));
    dark.push(...fan([...flat([a, b], -SUNK), b, a]));
    // Only edges that stand between the light and the boards.
    if (outwards(a.clone().add(b).multiplyScalar(0.5)).dot(shade) < 0) {
      shadow.push(...fan(flat([a, b, b.clone().add(shade), a.clone().add(shade)], BOARDS + 0.004)));
    }
  }

  return join(
    ...paint(boards, 'timber', 0.2),
    ...paint(dark, 'plum', -0.6),
    ...paint(shadow, 'timber', -0.95),
    ...paint(wood, 'timber', -0.3),
    ...paint(upright, 'paper', -0.25),
    ...paint(folded, 'paper', 0.2),
    ...paint(back, 'paper', -0.25),
  );
}
