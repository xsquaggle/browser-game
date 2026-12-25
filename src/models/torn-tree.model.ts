/** Where a tree stood: a small round hole. */
import { tear } from './parts/torn.ts';
import type { Tear } from './parts/torn.ts';
import type { BuildModel } from './types.ts';

const RADII = [0.27, 0.25, 0.28, 0.26, 0.27, 0.25, 0.28, 0.26, 0.25];

const HOLE: Tear = {
  outline: RADII.map((radius, i) => {
    const angle = -(i / RADII.length) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
  }),
  gaps: [0.06],
  flaps: [0.17, 0.1, 0.19, 0.12, 0.2, 0.09, 0.16],
  rim: 0.09,
};

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [{ name: 'hole', material: 'solid', geometry: tear(HOLE, 'near'), castsShadow: false }],
  far: tear(HOLE, 'far'),
});

export default build;
