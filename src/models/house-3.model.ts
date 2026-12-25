/** An oast house: a round tower for drying hops, with a crooked white cowl, and a barn that leans on it. */
import { curve, ink, join, turned } from './kit.ts';
import { CELLAR, casement, door, patch, roof, walls } from './parts/buildings.ts';
import type { BuildModel } from './types.ts';

const TOWER = { x: 0.32, radius: 0.36, wall: 0.74 };
/** Lower than a steeple, so that only the church has one. */
const CONE = 0.66;
const BARN = { x: -0.24, length: 0.78, depth: 0.66, wall: 0.4 };
const ROOF = { length: 0.98, depth: 0.96, height: 0.56, sag: 0.05, hip: 0.06 };

function tower(sides: number, steps: number) {
  const { radius, wall } = TOWER;
  return join(
    ink(turned([[radius, -CELLAR], [radius * 0.94, wall]], sides), 'paper', { tone: 0.06 }),
    ink(turned([[radius * 0.7, wall - 0.08], [radius * 1.24, wall - 0.06], [radius * 1.26, wall], ...curve([[radius * 0.98, wall + 0.13], [radius * 0.54, wall + 0.4], [0.1, wall + CONE]], steps), [0, wall + CONE]], sides), 'vermilion', { tone: ({ y }) => (y - wall - 0.3) * 0.35 }),
  );
}

/** A blunt hood, or it would pass for one more snowy peak. It nods away from the wind. */
const cowl = (sides: number, profile: readonly (readonly [number, number])[]) =>
  ink(turned(profile, sides).rotateZ(-0.5).translate(0, TOWER.wall + CONE - 0.02, 0), 'paper', { tone: 0.1 });

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'house',
      material: 'solid',
      geometry: join(
        join(tower(20, 3), cowl(12, [[0.1, -0.05], [0.17, -0.01], [0.12, 0.2], [0.08, 0.27], [0, 0.29]]), casement(0, 0.46, TOWER.radius * 0.97, 0.18), casement(0, 0.46, TOWER.radius * 0.97, 0.18).rotateY(Math.PI)).translate(TOWER.x, 0, 0),
        join(
          walls(BARN.length, BARN.depth, BARN.wall, ROOF),
          roof(ROOF).translate(0, BARN.wall - 0.04, 0),
          casement(-0.2, 0.2, BARN.depth / 2, 0.18), casement(-0.2, 0.2, -BARN.depth / 2, 0.18),
          casement(0, 0.46, BARN.length / 2, 0.17).rotateY(-Math.PI / 2),
          door(0.12, BARN.depth / 2),
        ).translate(BARN.x, 0, 0),
      ),
    },
  ],
  far: join(
    join(
      ink(turned([[TOWER.radius, -CELLAR], [TOWER.radius * 0.94, TOWER.wall]], 6), 'paper', { tone: 0.06 }),
      ink(turned([[TOWER.radius * 1.26, TOWER.wall - 0.04], [TOWER.radius * 0.56, TOWER.wall + 0.38], [0.1, TOWER.wall + CONE]], 6), 'vermilion'),
      cowl(4, [[0.18, 0], [0.1, 0.26], [0, 0.28]]),
    ).translate(TOWER.x, 0, 0),
    join(walls(BARN.length, BARN.depth, BARN.wall, ROOF, 'far'), roof(ROOF, 'far').translate(0, BARN.wall - 0.04, 0), patch(-0.1, 0.18, BARN.depth / 2 + 0.02, 0.4, 0.2)).translate(BARN.x, 0, 0),
  ),
});

export default build;
