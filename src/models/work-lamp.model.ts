/**
 * The lamp over the work, one on every machine. Lit means working.
 *
 * It hangs from above. The origin is the middle of its rim, where the light rig starts
 * the cone. The bulb turns itself on with the `glow` of its copy. No shaft of light is drawn
 * under it: the lit bulb and the pool of colour around the work say that it is on.
 */
import { curve, hung, ink, join, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'lamp',
      material: 'solid',
      // It swings from its collar when the hall shakes, slowly, as if it were heavier than it is.
      geometry: hung(join(
        ink(turned([[0.33, 0.02], [0.35, -0.02], [0.36, 0.02], ...curve([[0.32, 0.08], [0.23, 0.17], [0.11, 0.23], [0.08, 0.3]], 3), [0, 0.3]], 24), 'bottle', { tone: 0.15 }),
        ink(turned([[0.1, 0.27], [0.12, 0.3], [0.1, 0.33], [0.055, 0.34], [0.055, 0.4]], 14), 'brass'),
        // The bulb hangs below the shade as a whole, because it is all that shows where the light comes from.
        // A ball in steps of a sixteenth of a turn: every machine has one, and the fullest factory is close to its budget of triangles.
        ink(turned([[0, -0.37], [0.088, -0.352], [0.163, -0.303], [0.212, -0.228], [0.23, -0.14], [0.212, -0.052], [0.163, 0.023], [0, 0.03]], 18), 'bulb'),
      ), [0, 0.4, 0], 0.8),
    },
  ],
});

export default build;
