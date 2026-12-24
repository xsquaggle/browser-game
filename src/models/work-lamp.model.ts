/**
 * The lamp over the work, one on every machine. Lit means working.
 *
 * It hangs from above. The origin is the middle of its rim, where the light rig starts
 * the cone. The bulb turns itself on with the `glow` of its copy.
 */
import { curve, ink, join, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'lamp',
      material: 'solid',
      geometry: join(
        ink(turned([[0.33, 0.02], [0.35, -0.02], [0.36, 0.02], ...curve([[0.32, 0.08], [0.23, 0.17], [0.11, 0.23], [0.08, 0.3]], 3), [0, 0.3]], 24), 'bottle', { tone: 0.15 }),
        ink(turned([[0.1, 0.27], [0.12, 0.3], [0.1, 0.33], [0.055, 0.34], [0.055, 0.4]], 14), 'brass'),
        ink(turned([[0, -0.11], [0.1, -0.09], [0.17, -0.01], [0.32, 0.03], [0, 0.04]], 18), 'bulb'),
      ),
    },
  ],
});

export default build;
