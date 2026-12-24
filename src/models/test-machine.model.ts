/** NEUTRAL TEST SHAPE: a gantry over the strip with a hammer. Delete once a real machine exists. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Vector3 } from 'three';
import { join, paint } from './kit.ts';
import type { BuildModel } from './types.ts';

const post = (z: number) => paint(new CylinderGeometry(0.2, 0.35, 4.6, 6).translate(0, 2.2, z), '#6d7178');

const build: BuildModel = () => ({
  class: 'machine',
  parts: [
    {
      name: 'frame',
      material: 'solid',
      geometry: join([
        post(3.5),
        post(-3.5),
        paint(new BoxGeometry(0.7, 0.4, 7.4).translate(0, 4.4, 0), '#a9adb3'),
        // Marks the +X side, so a wrong orientation shows.
        paint(new ConeGeometry(0.2, 0.7, 4).rotateZ(-Math.PI / 2).translate(0.7, 4.4, 0), '#d8dadd'),
      ]),
    },
    {
      name: 'hammer',
      material: 'solid',
      position: new Vector3(0, 4.2, 0),
      geometry: join([
        paint(new CylinderGeometry(0.12, 0.12, 1.4, 6).translate(0, -0.7, 0), '#6d7178'),
        paint(new BoxGeometry(0.8, 0.3, 5.4).translate(0, -1.4, 0), '#d8dadd'),
      ]),
    },
  ],
});

export default build;
