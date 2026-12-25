/** Where a house stood: its four corners, and the paper torn off along the walls. */
import { tear } from './parts/torn.ts';
import type { Tear } from './parts/torn.ts';
import type { BuildModel } from './types.ts';

const [X, Z] = [0.55, 0.36];

const HOLE: Tear = {
  outline: [[X, Z], [X, -Z], [-X, -Z], [-X, Z]],
  // Those of the strip itself.
  gaps: [-0.25, 0.25],
  flaps: [0.17, 0.1, 0.18, 0.13, 0.11, 0.2, 0.16, 0.1],
  rim: 0.09,
};

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [{ name: 'hole', material: 'solid', geometry: tear(HOLE, 'near'), castsShadow: false }],
  far: tear(HOLE, 'far'),
});

export default build;
