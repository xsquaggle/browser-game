/** The striped awning of the station, which reaches out towards the train. */
import { awning, awningFar } from './parts/station.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'awning', material: 'solid', geometry: awning() }],
  far: awningFar(),
});

export default build;
