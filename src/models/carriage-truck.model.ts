/** What a carriage rolls on: a truck with two axles, one near each end. The wheels stand on y = 0, and it turns about its middle. */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate } from './kit.ts';
import { TRAIN, wheelset } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const AXLES = [-0.78, 0.78];

function frame(): BufferGeometry {
  const high = curve([[-1.26, 0.52], [-1.1, 0.62], [-0.5, 0.6], [-0.3, 0.74], [0.3, 0.74], [0.5, 0.6], [1.1, 0.62], [1.26, 0.52]], 2);
  const low = curve([[1.24, 0.34], [0.78, 0.3], [0.4, 0.36], [0, 0.3], [-0.4, 0.36], [-0.78, 0.3], [-1.24, 0.34]], 2);
  const outline = [...high, ...low].reverse();
  return join(
    ink(block(0.6, 0.3, 2.3, { bevel: 0.05 }).translate(0, 0.5, 0), 'bottle'),
    ...[-1, 1].flatMap((side) => [
      ink(plate(outline, 0.1, { bevel: 0.03 }).translate(0, 0, side * (TRAIN.gauge + 0.2)), 'bottle', { tone: 0.1 }),
      ...AXLES.map((x) => ink(block(0.22, 0.24, 0.12, { bevel: 0.04 }).translate(x, TRAIN.wheel - 0.12, side * (TRAIN.gauge + 0.25)), 'brass')),
    ]),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'frame', material: 'solid', geometry: frame() },
    ...AXLES.map((x, i) => ({
      name: `axle-${i + 1}`,
      material: 'solid' as const,
      position: new Vector3(x, TRAIN.wheel, 0),
      geometry: wheelset(TRAIN.wheel),
    })),
  ],
});

export default build;
