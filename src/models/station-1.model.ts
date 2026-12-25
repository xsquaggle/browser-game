/** One cell of the platform of the station. It alone bends with the wheels, eight slices side by side. */
import { platform, platformFar } from './parts/station.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'platform', material: 'solid', geometry: platform() }],
  far: platformFar(),
});

export default build;
