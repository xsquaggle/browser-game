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

const leg = (x: number, z: number, sides: number) => ink(turned([[0.034, 0], [0.05, 0.36]], sides).translate(x, 0, z), 'navy');
const ear = (side: number) =>
  ink(block(0.06, 0.17, 0.035, { bevel: 0.012, taper: 0.5 }).rotateX(side * 1.45).rotateY(side * -0.35).translate(0.44, 0.76, side * 0.07), 'navy');
const ball = (across: number, down: number) => crease(new SphereGeometry(1, across, down), ALL_SMOOTH);
/** The face is a wedge that points down and forward, as if grazing were next. */
const face = (across: number, down: number) =>
  ink(ball(across, down).scale(0.19, 0.115, 0.105).rotateZ(-0.7).translate(0.52, 0.66, 0), 'navy', { tone: 0.12 });
const shaded = (geometry: BufferGeometry) => ink(geometry, 'paper', { tone: (at) => (at.y - 0.45) * 0.9 });

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'sheep',
      material: 'solid',
      geometry: join(
        shaded(wool()),
        face(10, 7),
        // A curl falls over the forehead.
        ink(ball(9, 6).scale(0.13, 0.085, 0.11).rotateZ(0.2).translate(0.42, 0.79, 0), 'paper', { tone: 0.2 }),
        ink(ball(7, 5).scale(0.05, 0.11, 0.055).rotateZ(-0.35).translate(-0.47, 0.5, 0), 'paper'),
        ear(1), ear(-1),
        ...[[0.22, 0.13], [0.19, -0.13], [-0.22, 0.13], [-0.25, -0.13]].map(([x, z]) => leg(x!, z!, 5)),
      ),
    },
  ],
  // From far away: the cloud, the dark face, and two legs that stand for four.
  far: join(
    shaded(ball(8, 4).scale(0.5, 0.32, 0.28).translate(-0.02, 0.53, 0)),
    face(5, 3),
    leg(0.2, 0, 3), leg(-0.23, 0, 3),
  ),
});

export default build;
