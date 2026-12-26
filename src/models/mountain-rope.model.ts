/**
 * What the mountains hang from while they are let down: a rope from the roof with a brass eye at its end, one at each
 * corner of their frame. The origin is where the eye sits on the frame.
 */
import { block, ink, join, rod } from './kit.ts';
import { ring } from './parts/ironwork.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'eye',
      material: 'solid',
      castsShadow: false,
      geometry: join(
        ink(ring(0.55, 0.3, 0.26, 18, 0.05).translate(0, 0.55, 0), 'brass', { tone: 0.12 }),
        ink(block(0.8, 0.3, 0.5, { bevel: 0.05 }).translate(0, -0.12, 0), 'brass', { tone: -0.1 }),
      ),
    },
    // A metre of it. The animation makes it as long as it has to be.
    { name: 'rope', material: 'solid', castsShadow: false, parent: 'eye', geometry: ink(rod([[0, 0, 0], [0, 1, 0]], 0.09, { sides: 6 }), 'timber') },
  ],
});

export default build;
