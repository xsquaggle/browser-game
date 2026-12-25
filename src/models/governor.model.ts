/** The governor's spindle. Its wheel is a model of its own, and so are its two arms. See parts/governor.ts. */
import { spindle } from './parts/governor.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'spindle', material: 'solid', castsShadow: false, geometry: spindle() }],
});

export default build;
