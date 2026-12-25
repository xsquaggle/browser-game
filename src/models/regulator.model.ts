/**
 * The crank on the ledge, which later becomes the regulator.
 *
 * It faces whoever sits there: a brass disc, one arm and a red knob to take hold of. When the locomotive
 * takes over, the arm stands up, the knob folds up onto its end, and a notched arc fans out behind.
 *
 * The origin is the axle, which points into the carriage at +z. The ledge lies `REGULATOR.ledge` below it.
 */
import { Euler, Shape, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { REGULATOR } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { ledge: LEDGE, disc: DISC, arm: ARM, arc: ARC } = REGULATOR;

const facing = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

/** How far the whole thing is turned on its foot: enough to show that the knob stands out. */
const TURNED = 0.2;

/** A broad foot, square to the ledge, that carries a round back plate. Green, because it stands still. */
function stand(): BufferGeometry {
  const back = DISC + 0.028;
  const outline: [number, number][] = [[0.21, -LEDGE + 0.02], ...curve([[0.21, -LEDGE + 0.06], [0.13, -LEDGE + 0.095], [0.085, -0.25], [0.1, -0.15]], 3)];
  return join(
    ink(plate([...outline, ...[...outline].reverse().map(([x, y]) => [-x, y] as [number, number])], 0.13, { bevel: 0.015 }).translate(0, 0, -0.02).rotateY(-TURNED), 'bottle'),
    ink(facing(turned([[0, -0.07], [back - 0.02, -0.07], [back, -0.05], [back, 0.03], [back - 0.02, 0.045], [0, 0.045]], 36)), 'bottle'),
    ink(block(0.52, 0.045, 0.26, { bevel: 0.015 }).rotateY(-TURNED).translate(0, -LEDGE, -0.01), 'bottle', { tone: 0.15 }),
  );
}

/** The disc that goes round with the arm: a bright rim around a dark face, so that the arm stands off it. */
function disc(): BufferGeometry {
  return join(
    ink(facing(turned([[DISC - 0.034, 0.045], [DISC - 0.006, 0.045], [DISC, 0.052], [DISC, 0.08], [DISC - 0.008, 0.09], [DISC - 0.026, 0.09], [DISC - 0.034, 0.08]], 36)), 'brass'),
    ink(facing(turned([[DISC - 0.03, 0.06], [0, 0.06]], 36)), 'navy'),
  );
}

/** The arm at rest points straight up: a round boss that narrows, and an eye at its end. */
function arm(): BufferGeometry {
  const [boss, eye] = [0.052, 0.046];
  const side = curve([[boss, 0.01], [0.034, 0.1], [0.03, ARM * 0.62], [eye, ARM]], 3);
  const outline = [
    ...curve([[-boss, 0.01], [-boss * 0.72, -boss * 0.72], [0, -boss], [boss * 0.72, -boss * 0.72], [boss, 0.01]], 2),
    ...side.slice(1),
    ...curve([[eye, ARM], [eye * 0.72, ARM + eye * 0.72], [0, ARM + eye], [-eye * 0.72, ARM + eye * 0.72], [-eye, ARM]], 2).slice(1),
    ...[...side].reverse().slice(1, -1).map(([x, y]) => [-x, y] as [number, number]),
  ];
  return join(
    ink(plate(outline, 0.05, { bevel: 0.016 }).translate(0, 0, 0.115), 'brass', { tone: 0.4 }),
    ink(facing(turned([[0.026, 0.135], [0.026, 0.153], [0.018, 0.162], [0, 0.164]], 14)), 'brass'),
  );
}

/** What a hand takes hold of. It points into the carriage, and later along the arm. */
function handle(): BufferGeometry {
  return join(
    ink(facing(turned([[0.028, 0], [0.028, 0.05]], 12)), 'brass'),
    ink(facing(turned(curve([[0.034, 0.03], [0.062, 0.05], [0.09, 0.1], [0.086, 0.15], [0.05, 0.185], [0, 0.193]], 3), 22)), 'vermilion'),
    // One flat patch of light at its upper left, so that red stands off red roofs. The animation keeps it there.
    ink(facing(turned(curve([[0.0935, 0.112], [0.0885, 0.15], [0.07, 0.174], [0.052, 0.187]], 2), 8, 1.5)).rotateZ(-Math.PI * 0.75), 'vermilion', { tone: 1 }),
  );
}

/** The scale behind the lever: a notched arc on a web, all green because it stands still. The gap at its left end is for Stop. */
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
    ink(plate(ring(ARC - 0.055, ARC), 0.04, { bevel: 0.012, steps: 22 }).translate(0, 0, 0.02), 'bottle'),
    ...Array.from({ length: teeth }, (_, i) => {
      const angle = from + ((i + 0.5) / teeth) * (to - from) - Math.PI / 2;
      return ink(block(0.026, 0.045, 0.04, { bevel: 0.008, taper: [0.7, 1] }).translate(0, ARC - 0.01, 0.02).rotateZ(angle), 'bottle');
    }),
    ...[from + 0.05, Math.PI / 2, to - 0.05].map((angle) => ink(block(0.04, ARC - 0.09, 0.03, { bevel: 0.008 }).translate(0, 0.05, 0.012).rotateZ(angle - Math.PI / 2), 'bottle')),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'stand', material: 'solid', rotation: new Euler(0, TURNED, 0), castsShadow: false, geometry: stand() },
    { name: 'arc', material: 'solid', parent: 'stand', castsShadow: false, geometry: arc() },
    { name: 'disc', material: 'solid', parent: 'stand', castsShadow: false, geometry: disc() },
    { name: 'arm', material: 'solid', parent: 'stand', castsShadow: false, geometry: arm() },
    { name: 'handle', material: 'solid', parent: 'arm', position: new Vector3(0, ARM, 0.13), castsShadow: false, geometry: handle() },
  ],
});

export default build;
