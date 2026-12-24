/**
 * A sheep: a cloud, a wedge and four pegs. Pale wool against a dark face reads at any
 * size and either way up, by day on green and by night on blue.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, ink, join, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const ALL_SMOOTH = Math.PI;
const PUFFS = 9;

/**
 * One closed cloud. Seen from the side its outline is a row of curls with sharp notches
 * between them. They flatten toward the flanks, where the light needs one calm curve.
 */
function wool(): BufferGeometry {
  // Poles at the two flanks, so that the curls run around the outline.
  const geometry = new SphereGeometry(1, PUFFS * 4, 8).rotateX(Math.PI / 2);
  const position = geometry.getAttribute('position');
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const edge = Math.hypot(at.x, at.y);
    const turn = (Math.atan2(at.y, at.x) / (Math.PI * 2) + 1) * PUFFS;
    const curl = Math.sin((turn % 1) * Math.PI) ** 0.6;
    const out = 1 + (curl - 0.6) * 0.13 * edge ** 3;
    // Heavier behind and higher at the shoulder, or it would be an egg.
    const lift = 1 + at.x * 0.08;
    position.setXYZ(i, at.x * 0.45 * out, at.y * 0.31 * out * lift, at.z * (0.29 - at.x * 0.03));
  }
  return crease(geometry, 1).translate(0, 0.53, 0);
}

const build: BuildModel = () => {
  const leg = (x: number, z: number) => ink(turned([[0.034, 0], [0.05, 0.36]], 7).translate(x, 0, z), 'navy');
  const ear = (side: number) =>
    ink(block(0.06, 0.17, 0.035, { bevel: 0.012, taper: 0.5 }).rotateX(side * 1.45).rotateY(side * -0.35).translate(0.44, 0.76, side * 0.07), 'navy');
  return [
    {
      name: 'sheep',
      material: 'solid',
      geometry: join(
        ink(wool(), 'paper', { tone: (at) => (at.y - 0.45) * 0.9 }),
        // The face is a wedge that points down and forward, as if grazing were next.
        ink(crease(new SphereGeometry(1, 14, 9), ALL_SMOOTH).scale(0.19, 0.115, 0.105).rotateZ(-0.7).translate(0.52, 0.66, 0), 'navy', { tone: 0.12 }),
        // A curl falls over the forehead.
        ink(crease(new SphereGeometry(1, 10, 7), ALL_SMOOTH).scale(0.13, 0.085, 0.11).rotateZ(0.2).translate(0.42, 0.79, 0), 'paper', { tone: 0.2 }),
        ink(crease(new SphereGeometry(1, 8, 6), ALL_SMOOTH).scale(0.05, 0.11, 0.055).rotateZ(-0.35).translate(-0.47, 0.5, 0), 'paper'),
        ear(1), ear(-1),
        leg(0.22, 0.13), leg(0.19, -0.13), leg(-0.22, 0.13), leg(-0.25, -0.13),
      ),
    },
  ];
};

export default build;
