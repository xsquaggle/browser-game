/** A tall house that turns its gable to the train. Its upper floor leans out over the lower one. */
import { BoxGeometry } from 'three';
import { block, crease, ink, join } from './kit.ts';
import { CELLAR, casement, chimney, door, patch, roof, walls } from './parts/buildings.ts';
import type { BuildModel } from './types.ts';

/** Along the ridge, which runs away from the train here. */
const LENGTH = 0.86;
const DEPTH = 0.78;
const WALL = 0.8;
/** The lower floor. It is smaller on all four sides. */
const LOWER = { length: 0.72, depth: 0.6, height: 0.42 };
const ROOF = { length: 1.06, depth: 1.0, height: 0.86, sag: 0.05, hip: -0.05 };
const QUARTER = Math.PI / 2;
const FRONTS = [0, Math.PI];

const lower = () =>
  ink(crease(new BoxGeometry(LOWER.depth, LOWER.height + CELLAR, LOWER.length)), 'paper', { tone: 0.06 }).translate(0, (LOWER.height - CELLAR) / 2, 0);

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'house',
      material: 'solid',
      geometry: join(
        walls(LENGTH, DEPTH, WALL, ROOF, 'near', LOWER.height).rotateY(QUARTER),
        lower(),
        ink(block(DEPTH + 0.05, 0.08, LENGTH + 0.05, { bevel: 0.015 }), 'timber').translate(0, LOWER.height - 0.02, 0),
        roof(ROOF).rotateY(QUARTER).translate(0, WALL - 0.04, 0),
        chimney(-0.3, -0.16, 0.9, 1.36, 0.2),
        ...FRONTS.flatMap((turn) => [
          casement(-0.18, 0.66, LENGTH / 2, 0.19), casement(0.18, 0.66, LENGTH / 2, 0.19), casement(0, 1.02, LENGTH / 2, 0.18),
        ].map((window) => window.rotateY(turn))),
        ...[1, -1].map((side) => casement(0, 0.2, LOWER.depth / 2, 0.18).rotateY(side * QUARTER)),
        casement(0.15, 0.2, LOWER.length / 2, 0.18),
        door(-0.14, LOWER.length / 2, 0.19, 0.36),
      ),
    },
  ],
  far: join(
    walls(LENGTH, DEPTH, WALL, ROOF, 'far', LOWER.height).rotateY(QUARTER),
    lower(),
    roof(ROOF, 'far').rotateY(QUARTER).translate(0, WALL - 0.04, 0),
    chimney(-0.3, -0.16, 0.9, 1.36, 0.2, 'far'),
    ...FRONTS.flatMap((turn) => [patch(0, 0.64, LENGTH / 2 + 0.02, 0.5, 0.24).rotateY(turn), patch(0, 1.02, LENGTH / 2 + 0.02, 0.2, 0.24).rotateY(turn)]),
  ),
});

export default build;
