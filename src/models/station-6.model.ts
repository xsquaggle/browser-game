/** The clock tower, the last part of the station. It is nearly twelve. */
import { clock, clockFar } from './parts/station.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'clock', material: 'solid', geometry: clock() }],
  far: clockFar(),
});

export default build;
