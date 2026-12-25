/**
 * What the locomotive stands on while it is bolted down: one fat roller under each big wheel, in a cradle.
 * The wheels turn the rollers, and their shafts hand the turning on to the works.
 *
 * Its origin is that of the locomotive. For the last journey the cradle sinks, and the missing lengths of rail slide
 * out of the ends of the others until they meet.
 */
import { CircleGeometry, Euler, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { ROLLER } from '../techart/drive.ts';
import { around, block, crease, ink, join, plate, turned } from './kit.ts';
import { LAY } from './parts/drive-measures.ts';
import { bevelGear } from './parts/gears.ts';
import { LOCOMOTIVE } from './parts/locomotive-body.ts';
import { TRACK } from './parts/shed-measures.ts';
import { TRAIN } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const SIDES = [-1, 1];
const { radius: r } = ROLLER;
/** Where the rollers' shafts run. The wheels stand on y = 0. */
const SHAFT = -r;

/** Two rollers on one shaft, with the bevel gear in front that turns the works' long shaft. Its partner is in main-drive.model.ts. */
function roller(): BufferGeometry {
  const along = (piece: BufferGeometry, z: number) => piece.rotateX(Math.PI / 2).translate(0, 0, z);
  return join(
    ink(along(turned([[0.09, -1.62], [0.09, 1.62], [0, 1.66]], 10), 0), 'navy'),
    ...SIDES.map((z) => ink(along(turned([[0, -0.24], [r - 0.1, -0.24], [r, -0.19], [r, 0.19], [r - 0.1, 0.24], [0, 0.24]], 30), z * TRAIN.gauge), 'vermilion')),
    // Dark holes on the face towards the player, so that it is seen to turn.
    ...around(3, () => new CircleGeometry(0.075, 12).rotateX(-Math.PI / 2).translate(0, 0, 0.25), 'y').map((hole) => ink(along(crease(hole), TRAIN.gauge + 0.245), 'navy')),
    ...bevelGear().map((piece) => piece.translate(0, 0, LAY.z - TRACK.z)),
  );
}

/** A long beam on each side, low enough to leave the rollers in full view, and a bearing for every shaft. */
function cradle(): BufferGeometry {
  const { places } = LOCOMOTIVE.driver;
  const middle = (places[0]! + places[1]!) / 2;
  const half = (places[1]! - places[0]!) / 2 + 1.1;
  const bearing: [number, number][] = [[-0.5, -0.36], [0.5, -0.36], [0.2, 0.02], [0.14, 0.13], [0, 0.18], [-0.14, 0.13], [-0.2, 0.02]];
  return join(
    ...SIDES.flatMap((z) => [
      ink(block(half * 2, 0.22, 0.3, { bevel: 0.05 }).translate(middle, SHAFT - 0.56, z * 1.56), 'bottle'),
      ...places.flatMap((x) => [
        ink(plate(bearing, 0.16, { bevel: 0.03 }).translate(x, SHAFT, z * 1.56), 'bottle', { tone: 0.1 }),
        ink(turned([[0.13, 0], [0.13, 0.04], [0.08, 0.07], [0, 0.07]], 12).rotateX((z * Math.PI) / 2).translate(x, SHAFT, z * 1.64), 'brass'),
      ]),
    ]),
    ...[-1, 1].map((end) => ink(block(0.3, 0.2, 3.3, { bevel: 0.05 }).translate(middle + end * (half - 0.2), SHAFT - 0.55, 0), 'bottle', { tone: -0.1 })),
  );
}

const { from, to } = ROLLER.gap;

/**
 * Half of what is missing of the rails, from the end that they slide out of to where they meet. A little thinner than
 * those. The other half is the same one turned round, so that both are one shape to draw.
 */
function rails(): BufferGeometry {
  const half = (to - from) / 2;
  return join(...SIDES.map((z) => ink(block(half, 0.13, 0.13, { bevel: 0.03 }).translate(half / 2, -TRAIN.lift - TRAIN.rail, z * TRAIN.gauge), 'brass')));
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'cradle', material: 'solid', geometry: cradle() },
    ...LOCOMOTIVE.driver.places.map((x, i) => ({ name: `roller-${i + 1}`, material: 'solid' as const, position: new Vector3(x, SHAFT, 0), geometry: roller() })),
    { name: 'rails-left', material: 'solid', position: new Vector3(from, 0, 0), geometry: rails() },
    { name: 'rails-right', material: 'solid', position: new Vector3(to, 0, 0), rotation: new Euler(0, Math.PI, 0), geometry: rails() },
  ],
});

export default build;
