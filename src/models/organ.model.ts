/** For the model room: the case of the steam organ, without its boilers. In the shed it is drawn along with `main-drive`. */
import { Vector3 } from 'three';
import { ORGAN } from './parts/organ-measures.ts';
import { organCase, organNeedle } from './parts/organ.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'frame', material: 'solid', geometry: organCase() },
    { name: 'needle', material: 'solid', position: new Vector3(ORGAN.gauge.x, ORGAN.gauge.y, 0.17), geometry: organNeedle() },
  ],
});

export default build;
