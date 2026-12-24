/** NEUTRAL TEST SHAPE: a gantry over the strip with a hammer. Delete once a real machine exists. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Vector3 } from 'three';
import { crease, ink, join } from './kit.ts';
import type { BuildModel } from './types.ts';

const post = (z: number) => ink(crease(new CylinderGeometry(0.2, 0.35, 5, 6).translate(0, 2.3, z)), 'dusk');

const build: BuildModel = () => [
  {
    name: 'frame',
    material: 'solid',
    geometry: join(
      post(2.6),
      post(-2.6),
      ink(crease(new BoxGeometry(0.7, 0.5, 6).translate(0, 4.9, 0)), 'bulb'),
      // Marks the +X side, so a wrong orientation shows.
      ink(crease(new ConeGeometry(0.3, 0.7, 4).rotateZ(-Math.PI / 2).translate(0.7, 4.9, 0)), 'bulb'),
    ),
  },
  {
    name: 'hammer',
    material: 'solid',
    position: new Vector3(0, 4.6, 0),
    geometry: join(
      ink(crease(new CylinderGeometry(0.12, 0.12, 1.4, 6).translate(0, -0.7, 0)), 'dusk'),
      ink(crease(new BoxGeometry(0.8, 0.5, 3.4).translate(0, -1.5, 0)), 'bulb'),
    ),
  },
];

export default build;
