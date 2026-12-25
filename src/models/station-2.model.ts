/** The name board of the station: a place called Nearly, with nothing there. */
import { sign, signFar } from './parts/station.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'sign', material: 'solid', geometry: sign() }],
  far: signFar(),
});

export default build;
