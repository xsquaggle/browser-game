/**
 * A sheep: a cloud, a wedge and four pegs. Pale wool against a dark face reads at any
 * size and either way up, by day on green and by night on blue.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, ink, join, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const ALL_SMOOTH = Math.PI;

/** One closed cloud. The scallops run round the outline, so the silhouette says wool. */
function wool(): BufferGeometry {
  const geometry = new SphereGeometry(1, 20, 9);
  const position = geometry.getAttribute('position');
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const around = Math.atan2(at.y, at.x);
    const edge = Math.hypot(at.x, at.y);
    const puff = 1 + 0.07 * edge * edge * Math.cos(around * 8 + 0.4);
    const rump = at.x < 0 ? 1.06 : 1;
    position.setXYZ(i, at.x * 0.43 * puff, at.y * 0.3 * puff * rump, at.z * 0.27);
  }
  return crease(geometry, ALL_SMOOTH).translate(0, 0.5, 0);
}

const build: BuildModel = () => {
  const leg = (x: number, z: number) => ink(turned([[0.032, 0], [0.045, 0.3]], 5).translate(x, 0, z), 'navy');
  const ear = (side: number) =>
    ink(block(0.055, 0.15, 0.04, { bevel: 0.012, taper: 0.55 }).rotateX(side * 1.35).rotateZ(0.3).translate(0.4, 0.68, side * 0.06), 'navy');
  return [
    {
      name: 'sheep',
      material: 'solid',
      geometry: join(
        ink(wool(), 'paper', { tone: (at) => (at.y - 0.42) * 0.9 }),
        // The face is a wedge that points down and forward, as if grazing were next.
        ink(crease(new SphereGeometry(1, 9, 6), ALL_SMOOTH).scale(0.17, 0.115, 0.1).rotateZ(-0.62).translate(0.47, 0.6, 0), 'navy', { tone: 0.12 }),
        ear(1), ear(-1),
        leg(0.21, 0.12), leg(0.19, -0.12), leg(-0.21, 0.12), leg(-0.23, -0.12),
      ),
    },
  ];
};

export default build;
