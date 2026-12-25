/**
 * One boiler of the steam organ. All five are alike, and a taller one only stands further out of its socket. The lid hops
 * when there is hardly any steam left over. The origin is the middle of its top edge. See parts/organ.ts.
 */
import { Vector3 } from 'three';
import { ORGAN } from './parts/organ-measures.ts';
import { organLid, organPipe } from './parts/organ.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'pipe', material: 'solid', castsShadow: false, geometry: organPipe() },
    { name: 'lid', material: 'solid', castsShadow: false, position: new Vector3(0, 0.02, -ORGAN.pipe.radius), geometry: organLid() },
  ],
});

export default build;
