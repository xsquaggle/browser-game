/** A church, no more than one to a village. Its spire is tall, not quite straight, and the only green roof. */
import { BoxGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, curve, ink, join, turned } from './kit.ts';
import { CELLAR, arch, patch, roof, walls } from './parts/buildings.ts';
import { bend, reshape } from './parts/foliage.ts';
import type { Detail } from './parts/relief.ts';
import type { BuildModel } from './types.ts';

const NAVE = { x: 0.24, length: 0.92, depth: 0.66, wall: 0.54 };
const ROOF = { length: 1.04, depth: 0.86, height: 0.54, sag: 0.04, hip: 0.04 };
const TOWER = { x: -0.42, wide: 0.5, wall: 1.14 };
const TOP = 2.08;
const FRONTS = [1, -1];

/** Eight sides on a square tower, hollow where they meet it. It leans over more towards the tip. */
function spire(detail: Detail): BufferGeometry {
  const half = TOWER.wide / 2;
  const rise = TOP - TOWER.wall;
  const line: [number, number][] = [[half * 1.5, 0], [half * 0.98, rise * 0.17], [half * 0.44, rise * 0.55], [0, rise]];
  const cone = turned([[half * 1.25, -0.08], ...(detail === 'near' ? [[half * 1.5, -0.07] as const, ...curve(line, 2)] : line)], detail === 'near' ? 8 : 5);
  const crooked = reshape(cone.rotateY(Math.PI / 8), bend(0.26, 0.04), 0.4);
  return ink(crooked, 'bottle', { tone: ({ y }) => 0.12 + (y / rise - 0.5) * 0.2 }).translate(TOWER.x, TOWER.wall, 0);
}

const tower = (shape: BufferGeometry) => ink(shape, 'paper', { tone: 0.06 }).translate(TOWER.x, -CELLAR, 0);

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'house',
      material: 'solid',
      geometry: join(
        tower(block(TOWER.wide, TOWER.wall + CELLAR, TOWER.wide, { bevel: 0.02, taper: 0.93 })),
        spire('near'),
        join(walls(NAVE.length, NAVE.depth, NAVE.wall, ROOF), roof(ROOF).translate(0, NAVE.wall - 0.04, 0)).translate(NAVE.x, 0, 0),
        ...FRONTS.flatMap((side) => [0.06, 0.32, 0.58].map((x) => arch(0.12, 0.29).translate(x * side, 0.08, NAVE.depth / 2).rotateY(side > 0 ? 0 : Math.PI))),
        arch(0.17, 0.42).rotateY(Math.PI / 2).translate(NAVE.x + NAVE.length / 2, 0.2, 0),
        ...FRONTS.map((side) => arch(0.15, 0.28).rotateY(side > 0 ? 0 : Math.PI).translate(TOWER.x, 0.7, side * TOWER.wide * 0.475)),
        arch(0.2, 0.36, 'timber').translate(TOWER.x, 0, TOWER.wide / 2),
      ),
    },
  ],
  far: join(
    tower(crease(new BoxGeometry(TOWER.wide, TOWER.wall + CELLAR, TOWER.wide)).translate(0, (TOWER.wall + CELLAR) / 2, 0)),
    spire('far'),
    join(walls(NAVE.length, NAVE.depth, NAVE.wall, ROOF, 'far'), roof(ROOF, 'far').translate(0, NAVE.wall - 0.04, 0)).translate(NAVE.x, 0, 0),
    patch(NAVE.x + 0.06, 0.24, NAVE.depth / 2 + 0.02, 0.6, 0.24),
  ),
});

export default build;
