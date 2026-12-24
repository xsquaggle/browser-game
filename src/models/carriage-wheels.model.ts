/** What a carriage rolls on: two trucks with two axles each. The wheels stand on y = 0, and it is centred under its carriage. */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, rod } from './kit.ts';
import { TRAIN, wheelset } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

/** From the middle of the carriage to the middle of a truck, and from there to its axles. */
const TRUCK = 4.35;
const AXLES = [-0.78, 0.78];

function trucks(): BufferGeometry {
  const top = TRAIN.floor - 0.06;
  const pieces: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const z = side * 1;
    // A bow under the floor keeps a long carriage straight.
    pieces.push(ink(rod([[-3.1, top - 0.2, z], [-1.5, top - 0.5, z], [1.5, top - 0.5, z], [3.1, top - 0.2, z]], 0.045, { sides: 7 }), 'brass'));
    for (const x of [-1.5, 1.5]) pieces.push(ink(block(0.16, 0.34, 0.14, { bevel: 0.03 }).translate(x, top - 0.54, z), 'bottle'));
  }
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const high = curve([[-1.26, 0.52], [-1.1, 0.62], [-0.5, 0.6], [-0.3, 0.74], [0.3, 0.74], [0.5, 0.6], [1.1, 0.62], [1.26, 0.52]], 2);
      const low = curve([[1.24, 0.34], [0.78, 0.3], [0.4, 0.36], [0, 0.3], [-0.4, 0.36], [-0.78, 0.3], [-1.24, 0.34]], 2);
      pieces.push(
        ink(plate([...high, ...low].reverse(), 0.1, { bevel: 0.03 }).translate(end * TRUCK, 0, side * (TRAIN.gauge + 0.2)), 'bottle', { tone: 0.1 }),
        ...AXLES.map((x) => ink(block(0.22, 0.24, 0.12, { bevel: 0.04 }).translate(end * TRUCK + x, TRAIN.wheel - 0.12, side * (TRAIN.gauge + 0.25)), 'brass')),
      );
    }
    pieces.push(ink(block(0.6, 0.3, 2.3, { bevel: 0.05 }).translate(end * TRUCK, 0.5, 0), 'bottle'));
  }
  return join(...pieces);
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'trucks', material: 'solid', geometry: trucks() },
    ...[-1, 1].flatMap((end, i) => AXLES.map((x, k) => ({
      name: `axle-${i * 2 + k + 1}`,
      material: 'solid' as const,
      position: new Vector3(end * TRUCK + x, TRAIN.wheel, 0),
      geometry: wheelset(TRAIN.wheel),
    }))),
  ],
});

export default build;
