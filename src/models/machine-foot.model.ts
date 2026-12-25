/**
 * A bevel gear on a short striped shaft. Two of them stand at every machine's foot: one on the line shaft, inside which
 * its own shaft disappears, and one on the upright. The origin is where the two axes meet, and it looks along +z.
 */
import { TURNS } from '../techart/gearing.ts';
import { join } from './kit.ts';
import { LINE } from './parts/drive-measures.ts';
import { bevelGear, shaft } from './parts/gears.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => {
  const { foot: { scale, top }, y } = LINE;
  return {
    class: 'fixture',
    parts: [{
      name: 'gear', material: 'solid', castsShadow: false,
      geometry: join(...bevelGear({ small: true }).map((piece) => piece.scale(scale, scale, scale)), shaft(top - y, 0.075, TURNS.line).rotateY(Math.PI / 2)),
    }],
  };
};

export default build;
