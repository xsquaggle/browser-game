/** For the model room: the piece of the carriage's side out of which the conductor's arm comes. It has the origin of `till`. */
import { block, ink, join, plate, turned } from './kit.ts';
import { pathOf, arc } from './parts/ironwork.ts';
import { TILL } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { porthole: { x, y, z } } = TILL;
const HALF = 0.42;
const LOW = -0.86, HIGH = 0.3;
const THICK = 0.1;

const build: BuildModel = () => {
  const wall: [number, number][] = [[x - HALF, LOW], [x + HALF, LOW], [x + HALF, HIGH], [x - HALF, HIGH]];
  const line = (at: number, high: number, name: 'paper' | 'brass') => ink(block(HALF * 2 + 0.03, high, 0.05, { bevel: 0.012 }).translate(x, at, z), name);
  return {
    class: 'fixture',
    parts: [{
      name: 'wall',
      material: 'solid',
      geometry: join(
        ink(plate(wall, THICK, { bevel: 0.02, holes: [pathOf(arc(x, y, 0.2, 360, 0, 24).slice(0, -1))] }).translate(0, 0, z - THICK / 2), 'vermilion'),
        // Behind the porthole it is closed, or one looks through the ring.
        ink(plate(arc(x, y, 0.27, 0, 360, 24).slice(0, -1), 0.05, { bevel: 0.012 }).translate(0, 0, z - THICK - 0.02), 'bottle'),
        line(HIGH - 0.11, 0.075, 'paper'), line(HIGH - 0.17, 0.03, 'brass'), line(LOW + 0.14, 0.045, 'brass'),
        ink(block(HALF * 2 + 0.16, 0.1, 0.52, { bevel: 0.03 }).translate(x, LOW - 0.06, z - THICK / 2), 'bottle'),
        ...[-1, 1].flatMap((side) => [LOW + 0.3, HIGH - 0.27].map((at) => ink(turned([[0.026, 0], [0.026, 0.01], [0, 0.024]], 8).rotateX(Math.PI / 2).translate(x + side * (HALF - 0.09), at, z), 'brass'))),
      ),
    }],
  };
};

export default build;
