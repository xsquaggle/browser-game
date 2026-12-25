/**
 * The crane for whole carriages. It brings each one that is bought, and in the last scene it holds the
 * two upper ones by the rings on the topmost roof while the lowest one leaves, and lets them down one
 * after the other. Only then does it need the clamps between those two.
 *
 * The origin has the height and depth of the house. Along the track the crane can be anywhere.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, ink, join, turned } from './kit.ts';
import { craneArm, craneHook, craneRopes } from './parts/crane.ts';
import { CARRIAGE_CRANE, CRANE } from './parts/crane-measures.ts';
import { ring, slab } from './parts/ironwork.ts';
import { TRACK } from './parts/shed-measures.ts';
import { CARRIAGE_SIZE, STOREY } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { rings, above } = CARRIAGE_CRANE;
const EYE = rings.y + above;
const LINK = 0.42;
/** From a carriage's floor to the ring on its roof. */
const ROOF = CARRIAGE_CRANE.ring;

/** Links that stand across each other in turn, from the hook to the ring at one end of the roof. */
function chain(side: 1 | -1): BufferGeometry[] {
  const length = Math.hypot(rings.x, above);
  const count = Math.round(length / LINK);
  const lean = Math.atan2(side * rings.x, above);
  return Array.from({ length: count }, (_, i) => {
    const at = (i + 0.5) / count;
    const link = ring(0.3, 0.17, 0.13, 8, 0.03).scale(0.72, 1, 1);
    if (i % 2 === 1) link.rotateY(Math.PI / 2);
    return ink(link.rotateZ(lean).translate(side * rings.x * at, -above * at, 0), 'brass', { tone: 0.12 });
  });
}

/** Where a chain ends: an eye that stands on the roof. */
function eye(x: number): BufferGeometry[] {
  const roof = CARRIAGE_SIZE.roof - ROOF - above;
  return [
    ink(block(0.9, 0.16, 0.7, { bevel: 0.04 }).translate(x, roof - 0.04, 0), 'brass', { tone: 0.12 }),
    ink(ring(0.34, 0.17, 0.2, 16, 0.04).translate(x, roof + 0.3, 0), 'brass', { tone: 0.12 }),
  ];
}

/** Holds the roof of the middle carriage to the floor of the top one, at one corner. */
function clamp(x: number, side: 1 | -1): BufferGeometry[] {
  const floor = -ROOF - above;
  const low = floor - STOREY + CARRIAGE_SIZE.eaves - 0.3;
  const z = side * (CARRIAGE_SIZE.width / 2 + 0.12);
  return [
    ink(slab(0.26, floor - low + 0.25, 0.14).translate(x, low, z), 'brass', { tone: 0.12 }),
    ...[low + 0.18, floor + 0.05].map((y) => ink(turned([[0.2, 0], [0.2, 0.08], [0.1, 0.16], [0, 0.16]], 12).rotateX((side * Math.PI) / 2).translate(x, y, z + side * 0.06), 'brass', { tone: 0.3 })),
  ];
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'arm', material: 'solid', castsShadow: false, geometry: craneArm(TRACK.z) },
    { name: 'hook', material: 'solid', position: new Vector3(0, EYE, TRACK.z), geometry: craneHook() },
    ...([-1, 1] as const).map((side) => ({ name: side < 0 ? 'left' : 'right', material: 'solid' as const, parent: 'hook', geometry: join(...chain(side), ...eye(side * rings.x)) })),
    { name: 'clamps', material: 'solid', castsShadow: false, position: new Vector3(0, EYE, TRACK.z), geometry: join(...[-5.6, 5.6].flatMap((x) => [...clamp(x, 1), ...clamp(x, -1)])) },
    { name: 'ropes', material: 'solid', castsShadow: false, position: new Vector3(0, CRANE.arm, TRACK.z), geometry: craneRopes() },
  ],
});

export default build;
