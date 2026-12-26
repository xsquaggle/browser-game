/**
 * What the mountains hang from while they are let down: a tackle from the roof at each corner of their frame, with two
 * ropes round a pulley and a brass eye below it. The origin is where the eye sits on the frame.
 */
import { block, ink, join, rod } from './kit.ts';
import { ring } from './parts/ironwork.ts';
import type { BuildModel } from './types.ts';

/** From its place on the frame to the roof, up in the dark. While it is hoisted, the rest of it is above that. */
const LENGTH = 27.3;
const PULLEY = { y: 2.15, radius: 0.62 };
/** The pulley stands at an angle, so that both ropes are seen from the front and from the side. */
const ASKEW = 0.4;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'tackle',
      material: 'solid',
      castsShadow: false,
      geometry: join(
        ink(ring(0.75, 0.43, 0.36, 18, 0.07).translate(0, 0.75, 0), 'brass', { tone: 0.12 }),
        ink(block(1.1, 0.4, 0.8, { bevel: 0.07 }).translate(0, -0.12, 0), 'brass', { tone: -0.1 }),
        join(
          ...[-0.24, 0.24].map((z) => ink(block(1, 1.6, 0.12, { bevel: 0.05 }).translate(0, PULLEY.y - 0.8, z), 'bottle')),
          ink(ring(PULLEY.radius, 0.12, 0.3, 24, 0.04).translate(0, PULLEY.y, 0), 'vermilion'),
          ...[-1, 1].map((side) => ink(rod([[side * PULLEY.radius, PULLEY.y, 0], [side * PULLEY.radius, LENGTH, 0]], 0.17, { sides: 6 }), 'timber')),
        ).rotateY(ASKEW),
      ),
    },
  ],
});

export default build;
