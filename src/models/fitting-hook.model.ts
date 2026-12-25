/**
 * The hook on which a fitting comes down to its machine: the crane's, only as small as the job. The
 * animation makes its rope long enough to end out of sight. The origin is where the fitting hangs.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { curve, ink, join, plate, rod, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

function hook(): BufferGeometry {
  const outer = curve([[0.13, 0.86], [0.14, 0.62], [0.24, 0.4], [0.42, 0.1], [0.38, -0.18], [0.16, -0.38], [-0.14, -0.38], [-0.36, -0.2], [-0.42, 0.12]], 2);
  const inner = curve([[-0.28, 0.02], [-0.19, -0.12], [-0.04, -0.17], [0.11, -0.1], [0.16, 0.06], [0.08, 0.24], [-0.1, 0.4], [-0.14, 0.6], [-0.13, 0.86]], 2);
  return ink(plate([...outer, ...inner].reverse(), 0.22, { bevel: 0.05 }), 'vermilion', { tone: 0.12 });
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'hook',
      material: 'solid',
      castsShadow: false,
      geometry: join(
        hook(),
        ink(turned([[0.2, 0.8], [0.27, 0.92], [0.27, 1.12], [0.1, 1.3], [0, 1.3]], 12), 'brass', { tone: 0.12 }),
      ),
    },
    { name: 'rope', material: 'solid', castsShadow: false, position: new Vector3(0, 1.2, 0), geometry: ink(rod([[0, 0, 0], [0, 1, 0]], 0.045, { sides: 5 }), 'timber') },
  ],
});

export default build;
