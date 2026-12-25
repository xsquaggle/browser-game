/** A cottage: long and low, under a roof that is bigger than the house and sags in the middle. */
import { join } from './kit.ts';
import { casement, chimney, door, patch, roof, walls } from './parts/buildings.ts';
import type { BuildModel } from './types.ts';

const LENGTH = 1.2;
const DEPTH = 0.78;
const WALL = 0.5;
const ROOF = { length: 1.5, depth: 1.14, height: 0.8, sag: 0.1, hip: 0.1 };
const FRONTS = [1, -1];

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'house',
      material: 'solid',
      geometry: join(
        walls(LENGTH, DEPTH, WALL, ROOF),
        roof(ROOF).translate(0, WALL - 0.04, 0),
        chimney(0.42, -0.04, 0.95, 1.5),
        ...FRONTS.flatMap((side) => [-0.38, 0.38].map((x) => casement(x, 0.24, 0).translate(0, 0, (side * DEPTH) / 2))),
        ...FRONTS.map((side) => casement(0, 0.64, LENGTH / 2, 0.19).rotateY((side * Math.PI) / 2)),
        door(0, DEPTH / 2),
      ),
    },
  ],
  far: join(
    walls(LENGTH, DEPTH, WALL, ROOF, 'far'),
    roof(ROOF, 'far').translate(0, WALL - 0.04, 0),
    chimney(0.42, -0.04, 0.95, 1.5, 0.22, 'far'),
    ...FRONTS.flatMap((side) => [-0.36, 0.36].map((x) => patch(x, 0.22, DEPTH / 2 + 0.02, 0.26, 0.24).rotateY(side > 0 ? 0 : Math.PI))),
    ...FRONTS.map((side) => patch(0, 0.64, LENGTH / 2 + 0.02, 0.22, 0.24).rotateY((side * Math.PI) / 2)),
  ),
});

export default build;
