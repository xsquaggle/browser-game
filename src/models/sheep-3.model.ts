/** A ewe that lies down, with a lamb standing on her back to see further. */
import { BoxGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { crease, ink, join } from './kit.ts';
import { ball, ears, face, head, leg, shaded, wool } from './parts/flock.ts';
import type { BuildModel } from './types.ts';

const LYING = 0.32;
/** The lamb looks the other way, so that the two do not read as one tall sheep. */
const LAMB = { size: 0.52, y: 0.41 };
const lying = (geometry: BufferGeometry) => geometry.translate(0, -LYING, 0);
const lamb = (geometry: BufferGeometry) => geometry.scale(LAMB.size, LAMB.size, LAMB.size).rotateY(Math.PI - 0.35).translate(-0.06, LAMB.y, 0);

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'sheep',
      material: 'solid',
      geometry: join(
        lying(join(shaded(wool({ down: 6 })), ...head(8, 6), ...ears())),
        // Her forelegs are tucked under the chest and show in front of it.
        ...[0.12, -0.12].map((z) => ink(crease(new BoxGeometry(0.26, 0.08, 0.08)), 'navy').translate(0.4, 0, z)),
        lamb(join(
          shaded(wool({ puffs: 6, down: 5 })), face(7, 5),
          ...[[0.2, 0.13], [0.2, -0.13], [-0.24, 0.13], [-0.24, -0.13]].map(([x, z]) => leg(x!, z!, 3)),
        )),
      ),
    },
  ],
  far: join(
    lying(join(shaded(ball(7, 4).scale(0.5, 0.32, 0.28).translate(-0.02, 0.53, 0)), face(4, 3))),
    lamb(join(shaded(ball(5, 3).scale(0.5, 0.42, 0.28).translate(-0.02, 0.45, 0)), face(4, 3))),
  ),
});

export default build;
