/** NEUTRAL TEST SHAPE. Delete once a real tree exists. */
import { ConeGeometry, CylinderGeometry } from 'three';
import { join, paint } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'tree',
      material: 'solid',
      geometry: join([
        paint(new CylinderGeometry(0.08, 0.1, 0.4, 5).translate(0, 0.2, 0), '#6d7178'),
        paint(new ConeGeometry(0.45, 1.1, 8).translate(0, 0.85, 0), '#d8dadd'),
      ]),
    },
  ],
  far: join([paint(new ConeGeometry(0.45, 1.4, 4).translate(0, 0.7, 0), '#d8dadd')]),
});

export default build;
