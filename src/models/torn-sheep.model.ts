/** Where a sheep stood: four small feet, and no more. */
import { join } from './kit.ts';
import { tear } from './parts/torn.ts';
import type { Detail } from './parts/relief.ts';
import type { BuildModel } from './types.ts';

/** The feet of sheep.model.ts, a little further apart so that each reads on its own. */
const FEET = [[0.27, 0.15], [0.24, -0.16], [-0.25, 0.16], [-0.28, -0.14]] as const;

const foot = ([x, z]: readonly [number, number], turn: number, detail: Detail) =>
  tear({
    outline: [0, 1, 2, 3, 4].map((i) => {
      const angle = turn - (i / 5) * Math.PI * 2;
      return [Math.cos(angle) * 0.075, Math.sin(angle) * 0.07] as const;
    }),
    gaps: [],
    flaps: [0.03, 0.045, 0.02, 0.035],
    rim: 0.035,
  }, detail).translate(x, 0, z);

const feet = (detail: Detail) => join(...FEET.map((at, i) => foot(at, i * 1.3, detail)));

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [{ name: 'hole', material: 'solid', geometry: feet('near'), castsShadow: false }],
  far: feet('far'),
});

export default build;
