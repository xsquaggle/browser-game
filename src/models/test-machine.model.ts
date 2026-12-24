/** NEUTRAL TEST SHAPE. Delete once a real machine exists. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Vector3 } from 'three';
import { join, paint } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => [
  {
    name: 'body',
    material: 'solid',
    geometry: join([
      paint(new BoxGeometry(1.4, 0.2, 1.4).translate(0, 0.1, 0), '#6d7178'),
      paint(new CylinderGeometry(0.45, 0.6, 0.8, 8).translate(0, 0.6, 0), '#a9adb3'),
      // Marks the +X face, so a wrong orientation shows.
      paint(new ConeGeometry(0.18, 0.3, 4).rotateZ(-Math.PI / 2).translate(0.75, 0.35, 0), '#d8dadd'),
    ]),
  },
  {
    name: 'rotor',
    material: 'solid',
    position: new Vector3(0, 1.1, 0),
    geometry: join([
      paint(new BoxGeometry(1.1, 0.12, 0.2), '#d8dadd'),
      paint(new CylinderGeometry(0.12, 0.12, 0.25, 8), '#6d7178'),
    ]),
  },
];

export default build;
