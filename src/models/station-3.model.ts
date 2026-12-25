/** The waiting room of the station, before anybody has thought of a roof. */
import { house, houseFar } from './parts/station.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'house', material: 'solid', geometry: house() }],
  far: houseFar(),
});

export default build;
