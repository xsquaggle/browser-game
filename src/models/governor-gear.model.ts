/** The small gear that every wheel of the governor turns. The origin is where its axle meets the spindle. See parts/governor.ts. */
import { gear } from './parts/governor.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'gear', material: 'solid', castsShadow: false, geometry: gear() }],
});

export default build;
