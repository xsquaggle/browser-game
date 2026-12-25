/** One of the governor's two arms with its brass ball. The origin is that of the governor. See parts/governor.ts. */
import { Vector3 } from 'three';
import { SPINDLE, arm } from './parts/governor.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'arm', material: 'solid', castsShadow: false, position: new Vector3(0, SPINDLE.pivot, 0), geometry: arm() }],
});

export default build;
