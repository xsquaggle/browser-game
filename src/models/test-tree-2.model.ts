/** NEUTRAL TEST SHAPE: a second variety. Delete once a real tree exists. */
import { CylinderGeometry, IcosahedronGeometry } from 'three';
import { join, paint } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'tree',
      material: 'solid',
      geometry: join([
        paint(new CylinderGeometry(0.08, 0.1, 0.5, 5).translate(0, 0.25, 0), '#6d7178'),
        paint(new IcosahedronGeometry(0.42, 1).translate(0, 0.8, 0), '#c9ccd1'),
      ]),
    },
  ],
  far: join([paint(new CylinderGeometry(0.3, 0.3, 1.2, 4).translate(0, 0.62, 0), '#c9ccd1')]),
});

export default build;
