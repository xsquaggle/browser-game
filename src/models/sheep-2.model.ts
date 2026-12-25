/** A sheep that grazes: its nose is in the grass and its back slopes down to it. */
import { join } from './kit.ts';
import { ball, ears, face, head, leg, shaded, tail, wool } from './parts/flock.ts';
import type { BuildModel } from './types.ts';

/** Takes the head from where a sheep that stands holds it, down to the ground. */
const lowered = <T extends ReturnType<typeof face>>(geometry: T): T => geometry.translate(-0.42, -0.78, 0).rotateZ(-0.62).translate(0.53, 0.33, 0) as T;
const tilted = <T extends ReturnType<typeof face>>(geometry: T): T => geometry.translate(0, -0.53, 0).rotateZ(-0.16).translate(0, 0.54, 0) as T;

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'sheep',
      material: 'solid',
      geometry: join(
        shaded(tilted(wool({ down: 7 }))),
        // The neck.
        shaded(ball(9, 6).scale(0.2, 0.17, 0.17).rotateZ(-0.85).translate(0.43, 0.4, 0)),
        ...[...head(9, 6), ...ears()].map(lowered),
        tilted(tail()),
        ...[[0.2, 0.14], [0.27, -0.13], [-0.22, 0.13], [-0.27, -0.13]].map(([x, z]) => leg(x!, z!, 4)),
      ),
    },
  ],
  far: join(
    shaded(tilted(ball(8, 4).scale(0.5, 0.32, 0.28).translate(-0.02, 0.53, 0))),
    shaded(ball(4, 3).scale(0.24, 0.18, 0.17).rotateZ(-0.85).translate(0.43, 0.4, 0)),
    lowered(face(5, 3)),
    leg(0.22, 0, 3), leg(-0.25, 0, 3),
  ),
});

export default build;
