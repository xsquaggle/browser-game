/** The roof of the station, the largest red one on the strip. */
import { stationRoof, stationRoofFar } from './parts/station.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'roof', material: 'solid', geometry: stationRoof() }],
  far: stationRoofFar(),
});

export default build;
