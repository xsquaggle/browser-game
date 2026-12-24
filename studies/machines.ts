/** Rough stand-ins for machines other modelers will own. They only show colour code, size and silhouette. */
import type { BufferGeometry } from 'three';
import { around, block, curve, ink, join, plate, rod, turned } from '../src/models/kit.ts';
import { FITTINGS, RAIL } from '../src/models/measures.ts';
import { handWheel, pegDrumMount } from '../src/models/parts/machine-parts.ts';
import { pine } from './land.ts';

const foot = (z: number, w = 3.4) => ink(block(w, 0.44, 0.7, { bevel: 0.08, taper: [0.94, 0.8] }).translate(0, RAIL.foot, z), 'bottle', { tone: -0.12 });
const lampArm = () => { const { x, y, z } = FITTINGS['work-lamp']; return ink(rod([[0, 3.5, z], [0.7, 4.3, z], [x, y + 0.85, z], [x, y + 0.36, z]], 0.06, { bend: true, sides: 7 }), 'bottle'); };
const clockPost = () => ink(block(0.4, 1.6, 0.3, { bevel: 0.06 }).translate(0, 2.7, RAIL.z), 'bottle');
/** Portal: two tapered legs a side and a beam across. */
function portal(top: number, spread: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const z = s * RAIL.z;
    for (const x of [-1, 1]) out.push(ink(plate(curve([[x * spread - 0.24, RAIL.foot + 0.4], [x * spread * 0.62 - 0.2, 1.6], [x * 0.2 - 0.22, top], [x * 0.2 + 0.22, top], [x * spread * 0.62 + 0.2, 1.6], [x * spread + 0.24, RAIL.foot + 0.4]], 1), 0.32, { bevel: 0.07 }).translate(0, 0, z), 'bottle', { tone: (p) => (p.y - 1.4) * 0.12 }));
    out.push(foot(z));
  }
  return out;
}
export function flocker(): BufferGeometry {
  return join(
    ...portal(3.4, 1.35), ...pegDrumMount(), clockPost(), lampArm(),
    ink(block(0.55, 0.42, RAIL.z * 2 - 0.1, { bevel: 0.08 }).translate(0, 3.3, 0), 'bottle', { tone: 0.1 }),
    ink(turned([[1.72, 0.7], [1.78, 0.78], [1.7, 0.9], ...curve([[1.55, 0.98], [1.18, 1.3], [0.92, 1.9], [0.78, 2.35], [0.4, 2.62], [0.2, 2.68]], 4), [0.2, 3.3]], 40), 'brass', { tone: (p) => (p.y - 1.4) * 0.16 }),
    ink(turned([[1.6, 0.72], [1.4, 0.98], [0, 1.3]], 32), 'plum'),
    ...[2.92, 3.08].map((y) => ink(turned([[0.2, y], [0.46, y], [0.46, y + 0.08], [0.2, y + 0.08]], 24), 'vermilion')),
    ...[-2.1, 2.1].map((z) => ink(turned([[0.72, 0.8], [0.76, 0.86], ...curve([[0.66, 0.95], [0.44, 1.3], [0.32, 1.7], [0.1, 1.86]], 3), [0.1, 3.3]], 26).translate(0, 0, z), 'brass', { tone: (p) => (p.y - 1.2) * 0.2 })),
  );
}
export function planter(): BufferGeometry {
  const hub = 2.38, tree = pine(8);
  const arms = around(8, () => {
    const pieces = [ink(plate([[-0.13, 0.3], [0.13, 0.3], [0.07, 1.05], [-0.07, 1.05]], 0.2, { bevel: 0.04 }), 'vermilion')];
    return join(...[-2.1, -0.7, 0.7, 2.1].flatMap((z) => [
      ...pieces.map((p) => p.clone().translate(0, 0, z)),
      ink(turned([[0.1, 0.95], [0.17, 1.1], [0.19, 1.22], [0.12, 1.2]], 12).translate(0, 0, z), 'brass'),
      tree.clone().scale(0.62, 0.62, 0.62).translate(0, 1.16, z),
    ]));
  }, 'z');
  return join(
    ...portal(2.6, 1.5), ...pegDrumMount(), clockPost(), lampArm(),
    ...[-1, 1].flatMap((s) => [
      ink(plate([[-0.3, 2.3], [0.3, 2.3], [0.2, 3.7], [-0.2, 3.7]], 0.3, { bevel: 0.06 }).translate(0, 0, s * RAIL.z), 'bottle'),
      ink(turned([[0.44, 0], [0.44, 0.12], [0.3, 0.2], [0, 0.22]], 26).rotateX((s * Math.PI) / 2).translate(0, hub, s * (RAIL.z + 0.14)), 'brass')]),
    ...arms.map((a) => a.translate(0, hub, 0)),
    ink(turned([[0.32, -2.7], [0.32, 2.7]], 20).rotateX(Math.PI / 2).translate(0, hub, 0), 'vermilion'),
    ink(turned([[0.14, -RAIL.z], [0.14, RAIL.z]], 12).rotateX(Math.PI / 2).translate(0, hub, 0), 'bottle'),
  );
}
export function press(): BufferGeometry {
  const y = 1.75;
  return join(
    ...[-1, 1].flatMap((s) => [
      ...[-1, 1].map((x) => ink(block(0.42, 4.1, 0.42, { bevel: 0.08, taper: 0.8, lean: [-x * 0.3, 0] }).translate(x * 1.35, RAIL.foot + 0.2, s * RAIL.z), 'bottle', { tone: (p) => (p.y - 1.4) * 0.12 })), foot(s * RAIL.z, 3.7),
      ink(block(2.5, 0.4, 0.5, { bevel: 0.07 }).translate(0, 3.2, s * RAIL.z), 'bottle')]),
    ...pegDrumMount(), clockPost(), lampArm(),
    ink(block(0.6, 0.44, RAIL.z * 2 - 0.1, { bevel: 0.08 }).translate(0, 3.2, 0), 'bottle', { tone: 0.1 }),
    // The hammer is a street of roofs, upside down: what it stamps is what it leaves.
    ink(block(2.5, 0.8, 5.5, { bevel: 0.1, taper: [0.72, 0.94] }).translate(0, y, 0), 'vermilion'),
    ink(block(2.6, 0.2, 5.6, { bevel: 0.05 }).translate(0, y - 0.18, 0), 'brass'),
    ...[-1.9, -0.65, 0.65, 1.9].flatMap((z) => [-0.62, 0.62].map((x) => ink(plate([[-0.45, 0], [0.45, 0], [0.4, -0.3], [0, -0.62], [-0.4, -0.3]], 0.86, { bevel: 0.03 }).rotateY(Math.PI / 2).translate(x, y - 0.16, z), 'brass'))),
    ...[-1.5, 1.5].flatMap((z) => [ink(turned([[0.16, 0], [0.16, 1.2]], 14).translate(0, y + 0.7, z), 'brass'), ...handWheel(0.5).map((g) => g.translate(0, 3.95, z))]),
  );
}
/** The roll of blank ground: a spiral of paper, taller than the train. */
export function roll(radius: number): BufferGeometry {
  const rings = 7;
  const out: BufferGeometry[] = [ink(turned([[radius, -2.95], [radius, 2.95]], 64).rotateX(Math.PI / 2), 'paper')];
  for (const s of [-1, 1]) {
    for (let i = 0; i < rings; i++) {
      const r1 = radius - (i * (radius - 0.7)) / rings, r0 = radius - ((i + 1) * (radius - 0.7)) / rings;
      out.push(ink(turned([[r0, 0], [r1 - 0.045, 0.0], [r1, -0.05]].reverse() as [number, number][], 56).rotateX((s * Math.PI) / 2).translate(0, 0, s * 2.95 + s * 0.05), 'paper', { tone: i % 2 ? -0.12 : 0.02 }));
      out.push(ink(turned([[r0 - 0.02, 0.012], [r0 + 0.03, 0.012]].reverse() as [number, number][], 56).rotateX((s * Math.PI) / 2).translate(0, 0, s * 3.0), 'plum'));
    }
    out.push(ink(turned([[0, 0.34], [0.3, 0.34], [0.42, 0.2], [0.82, 0.16], [0.86, 0.08], [0.86, 0]].reverse() as [number, number][], 32).rotateX((s * Math.PI) / 2).translate(0, 0, s * 3.0), 'vermilion'));
  }
  return join(...out);
}
export function rollStand(h: number): BufferGeometry {
  return join(...[-1, 1].flatMap((s) => [
    ...[-1, 1].map((x) => ink(plate([[x * 2.0 - 0.3, -h], [x * 2.0 + 0.3, -h], [x * 0.12 + 0.24, 0.1], [x * 0.12 - 0.24, 0.1]], 0.36, { bevel: 0.07 }).translate(0, 0, s * 3.7), 'bottle', { tone: (p) => p.y / h * 0.5 + 0.2 })),
    ink(turned([[0.46, 0], [0.46, 0.2], [0.3, 0.3], [0, 0.32]], 24).rotateX((s * Math.PI) / 2).translate(0, 0, s * 3.75), 'brass')]));
}
