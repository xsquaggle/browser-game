/**
 * A sheep: a cloud, a wedge and four pegs. Pale wool against a dark face reads at any
 * size and either way up, by day on green and by night on blue.
 */
import { join } from './kit.ts';
import { ball, ears, face, head, leg, shaded, tail, wool } from './parts/flock.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'sheep',
      material: 'solid',
      geometry: join(
        shaded(wool()),
        ...head(),
        tail(),
        ...ears(),
        ...[[0.22, 0.13], [0.19, -0.13], [-0.22, 0.13], [-0.25, -0.13]].map(([x, z]) => leg(x!, z!, 5)),
      ),
    },
  ],
  // From far away: the cloud, the dark face, and two legs that stand for four.
  far: join(
    shaded(ball(8, 4).scale(0.5, 0.32, 0.28).translate(-0.02, 0.53, 0)),
    face(5, 3),
    leg(0.2, 0, 3), leg(-0.23, 0, 3),
  ),
});

export default build;
