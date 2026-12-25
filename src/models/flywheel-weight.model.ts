/** One of a flywheel's three brass weights. The origin is that of the wheel, see run-flywheel.model.ts. */
import { ink, turned } from './kit.ts';
import { FLYWHEEL } from './parts/drive-measures.ts';
import type { BuildModel } from './types.ts';

const { weight: r, z } = FLYWHEEL;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'weight', material: 'solid', castsShadow: false,
    geometry: ink(turned([[0, -0.17], [r - 0.03, -0.17], [r, -0.14], [r, 0.14], [r - 0.05, 0.19], [r * 0.45, 0.19], [r * 0.4, 0.23], [0, 0.23]], 20).rotateX(Math.PI / 2).translate(0, 0, z), 'brass', { tone: 0.2 }),
  }],
});

export default build;
