/** Two bays of the shaft that runs along in front of a run. Its stripe goes with the strip, or twice as fast. */
import { TURNS } from '../techart/gearing.ts';
import { LINE } from './parts/drive-measures.ts';
import { shaft } from './parts/gears.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'shaft', material: 'solid', castsShadow: false, geometry: shaft(LINE.length, LINE.radius, TURNS.line) }],
});

export default build;
