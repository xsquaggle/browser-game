/** NEUTRAL TEST SHAPE. Delete once a real tree exists. */
import { ConeGeometry, CylinderGeometry } from 'three';
import { crease, ink, join } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => [
  {
    name: 'tree',
    material: 'solid',
    geometry: join(
      ink(crease(new CylinderGeometry(0.08, 0.1, 0.5, 5).translate(0, 0.2, 0)), 'dusk'),
      ink(crease(new ConeGeometry(0.5, 1.4, 6).translate(0, 1.1, 0)), 'bulb'),
    ),
  },
];

export default build;
