/** NEUTRAL TEST SHAPE: a second variety. Delete once a real tree exists. */
import { CylinderGeometry, IcosahedronGeometry } from 'three';
import { crease, ink, join } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'tree',
      material: 'solid',
      geometry: join(
        ink(crease(new CylinderGeometry(0.08, 0.1, 0.5, 5).translate(0, 0.25, 0)), 'dusk'),
        ink(crease(new IcosahedronGeometry(0.42, 1).translate(0, 0.8, 0)), 'bulb'),
      ),
    },
  ],
  far: join(ink(crease(new CylinderGeometry(0.3, 0.3, 1.2, 4).translate(0, 0.62, 0)), 'bulb')),
});

export default build;
