/**
 * The shed from outside, for the last scene. It takes the place of the whole works once the camera
 * has gone through the doors: only a dark hall is left behind them, and the doors stay where they are.
 *
 * The origin is the house.
 */
import { outside } from './parts/outside.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'front', material: 'solid', geometry: outside.front() },
    { name: 'roof', material: 'solid', geometry: outside.roof() },
    { name: 'walls', material: 'solid', geometry: outside.walls() },
    { name: 'dark', material: 'solid', castsShadow: false, geometry: outside.dark() },
  ],
});

export default build;
