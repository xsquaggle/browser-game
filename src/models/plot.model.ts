/** For the model room: a small piece of land on five boards, for what stands on land to stand on, and to hang from. */
import { plot } from './parts/sample.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'plot', material: 'solid', geometry: plot() }],
});

export default build;
