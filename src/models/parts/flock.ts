/** What all sheep are made of. Pale wool against a dark face and dark legs. */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, ink, turned } from '../kit.ts';

const ALL_SMOOTH = Math.PI;
/** How high the middle of the wool is while the sheep stands. */
export const WOOL = 0.53;

/**
 * One closed cloud. Seen from the side its outline is a row of curls with sharp notches
 * between them. They flatten toward the flanks, where the light needs one calm curve.
 */
export function wool({ puffs = 9, steps = 4, down = 8 } = {}): BufferGeometry {
  // Poles at the two flanks, so that the curls run around the outline.
  const geometry = new SphereGeometry(1, puffs * steps, down).rotateX(Math.PI / 2);
  const position = geometry.getAttribute('position');
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const edge = Math.hypot(at.x, at.y);
    const turn = (Math.atan2(at.y, at.x) / (Math.PI * 2) + 1) * puffs;
    const curl = Math.sin((turn % 1) * Math.PI) ** 0.6;
    const out = 1 + (curl - 0.6) * 0.13 * edge ** 3;
    // Heavier behind and higher at the shoulder, or it would be an egg.
    const lift = 1 + at.x * 0.08;
    position.setXYZ(i, at.x * 0.45 * out, at.y * 0.31 * out * lift, at.z * (0.29 - at.x * 0.03));
  }
  return crease(geometry, 1).translate(0, WOOL, 0);
}

export const leg = (x: number, z: number, sides: number, high = 0.36) => ink(turned([[0.034, 0], [0.05, high]], sides).translate(x, 0, z), 'navy');
const ear = (side: number) =>
  ink(block(0.06, 0.17, 0.035, { bevel: 0.012, taper: 0.5 }).rotateX(side * 1.45).rotateY(side * -0.35).translate(0.44, 0.76, side * 0.07), 'navy');
export const ball = (across: number, down: number) => crease(new SphereGeometry(1, across, down), ALL_SMOOTH);
/** The face is a wedge that points down and forward, as if grazing were next. */
export const face = (across: number, down: number) =>
  ink(ball(across, down).scale(0.19, 0.115, 0.105).rotateZ(-0.7).translate(0.52, 0.66, 0), 'navy', { tone: 0.12 });
/** Lighter towards the back and darker towards the belly. */
export const shaded = (geometry: BufferGeometry) => ink(geometry, 'paper', { tone: (at) => (at.y - 0.45) * 0.9 });
/** The face, a curl that falls over the forehead, and the ears. It sits where a sheep that stands holds it. */
export const head = (across = 10, down = 7) => [
  face(across, down),
  ink(ball(across - 1, down - 1).scale(0.13, 0.085, 0.11).rotateZ(0.2).translate(0.42, 0.79, 0), 'paper', { tone: 0.2 }),
];
export const ears = () => [ear(1), ear(-1)];
export const tail = () => ink(ball(7, 5).scale(0.05, 0.11, 0.055).rotateZ(-0.35).translate(-0.47, 0.5, 0), 'paper');
