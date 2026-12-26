/** For the model room: what the governor stands on, with the end of the shaft that turns it. In the shed all of it is a part of `main-drive`. */
import { block, ink, join, turned } from './kit.ts';
import { AXLES, GOVERNOR } from './parts/drive-measures.ts';
import { stand } from './parts/governor.ts';
import type { BuildModel } from './types.ts';

const { cross } = AXLES;
const { x, spindle, z } = GOVERNOR;
/** From the shaft down to the floor. The biggest wheel turns over it. */
const HIGH = 1.95;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'stand',
    material: 'solid',
    geometry: join(
      ...stand(),
      ink(block(2.3, 0.24, 0.34, { bevel: 0.05 }).translate(x, cross.y - 0.12, spindle), 'bottle', { tone: 0.1 }),
      ink(block(0.6, HIGH - 0.3, 0.5, { bevel: 0.07, taper: 0.75 }).translate(x, cross.y - HIGH + 0.2, spindle - 0.1), 'bottle'),
      ink(block(2.5, 0.26, 1.9, { bevel: 0.08 }).translate(x, cross.y - HIGH, spindle), 'bottle', { tone: 0.15 }),
      // The cross shaft comes from the front and ends in the beam.
      ink(turned([[0.13, spindle], [0.13, z + 0.55], [0, z + 0.55]], 16).rotateX(Math.PI / 2).translate(cross.x, cross.y, 0), 'plum', { tone: 0.1 }),
      ink(turned([[0.24, spindle + 0.12], [0.24, spindle + 0.24], [0, spindle + 0.24]], 18).rotateX(Math.PI / 2).translate(cross.x, cross.y, 0), 'brass'),
    ),
  }],
});

export default build;
