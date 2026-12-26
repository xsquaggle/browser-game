/**
 * For the model room: a piece of the rail of the night carriage, as it stands on its wheels. Turned over, the carriage hangs from it,
 * as it does over the return run.
 */
import { block, ink, join } from './kit.ts';
import { TRAIN } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

/** Room for the carriage to roll to and fro. */
const TRACK_LENGTH = 9.8;
const TIES = [-1, 0, 1].map((i) => i * (TRACK_LENGTH / 2 - 0.9));

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'track',
    material: 'solid',
    geometry: join(
      ...[-1, 1].flatMap((side) => {
        const at = side * TRAIN.gauge;
        return [
          ink(block(TRACK_LENGTH, 0.1, 0.15, { bevel: 0.03 }).translate(0, -0.1, at), 'brass', { tone: 0.05 }),
          ink(block(TRACK_LENGTH, 0.21, 0.07).translate(0, -0.29, at), 'bottle', { tone: -0.1 }),
          ink(block(TRACK_LENGTH + 0.1, 0.12, 0.26, { bevel: 0.03 }).translate(0, -0.39, at), 'bottle', { tone: 0.12 }),
          ...[-1, 1].map((end) => ink(block(0.16, 0.69, 0.26, { bevel: 0.04 }).translate((end * TRACK_LENGTH) / 2, -0.29, at), 'bottle', { tone: 0.15 })),
        ];
      }),
      ...TIES.map((x) => ink(block(0.5, 0.18, TRAIN.gauge * 2 + 0.9, { bevel: 0.05 }).translate(x, -0.57, 0), 'bottle', { tone: 0.2 })),
    ),
  }],
});

export default build;
