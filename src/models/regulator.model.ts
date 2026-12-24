/**
 * The crank on the ledge, which later becomes the regulator.
 *
 * One brass arm on one axle does both jobs. As a crank it goes round, with its handle pointing at
 * whoever sits there. When the locomotive takes over, the arm stands up, the handle folds away
 * into it as the knob of a lever, and a notched arc fans out behind.
 *
 * The origin is the axle, and the ledge lies LEDGE below it. The axle points into the carriage, at +z,
 * and a little to the right, so that the player sees the handle from its side.
 */
import { Euler, Shape, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { REGULATOR } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { ledge: LEDGE, arm: ARM, arc: ARC } = REGULATOR;

const facing = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

/** How far the whole thing is turned on its foot. */
const TURNED = 0.72;

/** A broad foot that carries a round bearing. Green, because it stands still. */
function stand(): BufferGeometry {
  const outline = curve([[0.2, -LEDGE + 0.02], [0.13, -LEDGE + 0.055], [0.075, -0.15], [0.105, -0.06], [0.125, 0.01], [0.09, 0.09], [0, 0.125]], 3);
  return join(
    ink(plate([...outline, ...[...outline].reverse().slice(1).map(([x, y]) => [-x, y] as [number, number])], 0.13, { bevel: 0.03 }).translate(0, 0, -0.02), 'bottle'),
    ink(block(0.5, 0.045, 0.24, { bevel: 0.015 }).translate(0, -LEDGE, -0.01), 'bottle', { tone: 0.15 }),
    ink(facing(turned([[0.1, 0.03], [0.1, 0.05], [0.085, 0.065], [0, 0.065]], 20)), 'brass'),
  );
}

/** The arm at rest points straight up: a round boss that narrows, and an eye at its end. */
function arm(): BufferGeometry {
  const side = curve([[0.078, 0.01], [0.05, 0.1], [0.036, ARM * 0.62], [0.056, ARM]], 3);
  const outline = [
    ...curve([[-0.078, 0.01], [-0.055, -0.055], [0, -0.078], [0.055, -0.055], [0.078, 0.01]], 2),
    ...side.slice(1),
    ...curve([[0.056, ARM], [0.04, ARM + 0.04], [0, ARM + 0.057], [-0.04, ARM + 0.04], [-0.056, ARM]], 2).slice(1),
    ...[...side].reverse().slice(1, -1).map(([x, y]) => [-x, y] as [number, number]),
  ];
  return join(
    ink(plate(outline, 0.06, { bevel: 0.018 }).translate(0, 0, 0.1), 'brass'),
    ink(facing(turned([[0.045, 0.125], [0.045, 0.15], [0.03, 0.165], [0, 0.167]], 12)), 'brass'),
  );
}

/** What a hand takes hold of. It points into the carriage, and later along the arm. */
function handle(): BufferGeometry {
  return join(
    ink(facing(turned([[0.026, 0], [0.026, 0.05]], 10)), 'brass'),
    ink(facing(turned(curve([[0.034, 0.035], [0.056, 0.055], [0.05, 0.12], [0.064, 0.19], [0.048, 0.235], [0, 0.245]], 3), 16)), 'vermilion'),
  );
}

/** The scale behind the lever: a notched brass arc on a green web. The gap at its left end is for Stop. */
function arc(): BufferGeometry {
  const [from, to] = [Math.PI * 0.14, Math.PI * 0.86];
  const ring = (inner: number, outer: number) => {
    const shape = new Shape();
    shape.absarc(0, 0, outer, from, to, false);
    shape.absarc(0, 0, inner, to, from, true);
    return shape;
  };
  const teeth = 9;
  return join(
    ink(plate(ring(ARC - 0.055, ARC), 0.04, { bevel: 0.012, steps: 22 }).translate(0, 0, 0.02), 'brass'),
    ...Array.from({ length: teeth }, (_, i) => {
      const angle = from + ((i + 0.5) / teeth) * (to - from) - Math.PI / 2;
      return ink(block(0.026, 0.045, 0.04, { bevel: 0.008, taper: [0.7, 1] }).translate(0, ARC - 0.01, 0.02).rotateZ(angle), 'brass');
    }),
    ...[from + 0.05, Math.PI / 2, to - 0.05].map((angle) => ink(block(0.04, ARC - 0.09, 0.03, { bevel: 0.008 }).translate(0, 0.05, 0.012).rotateZ(angle - Math.PI / 2), 'bottle')),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'stand', material: 'solid', rotation: new Euler(0, TURNED, 0), castsShadow: false, geometry: stand() },
    { name: 'arc', material: 'solid', parent: 'stand', castsShadow: false, geometry: arc() },
    { name: 'arm', material: 'solid', parent: 'stand', castsShadow: false, geometry: arm() },
    { name: 'handle', material: 'solid', parent: 'arm', position: new Vector3(0, ARM, 0.125), castsShadow: false, geometry: handle() },
  ],
});

export default build;
