/**
 * Crimper: two lobed rollers that chew flat ground into hills, like a mangle.
 *
 * What the silhouette says: a flower-shaped roller too big for its frame. The lobes are
 * the shape of the hills they leave behind, and one lobe passes for each hill.
 */
import { Shape, Vector2, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { BAY, bolts, handWheel, lampBulb, pegDrumMount, workLamp } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

export const LOBES = 5;
const UPPER = { y: 1.86, core: 1.24, lobe: 0.44 };
const LOWER = { y: -1.58, core: 0.76, lobe: 0.24 };
const BANDS = 3;

/** A lobed disc. The tops are broad and the valleys narrow, as hills are. */
function lobedOutline(core: number, lobe: number, count: number): Shape {
  const steps = count * 10;
  return new Shape(
    Array.from({ length: steps }, (_, i) => {
      const angle = (i / steps) * Math.PI * 2;
      const wave = 0.5 + 0.5 * Math.cos(angle * count);
      const radius = core + lobe * Math.pow(wave, 0.72);
      return new Vector2(Math.sin(angle) * radius, -Math.cos(angle) * radius);
    }),
  );
}

/** Three lobed bands side by side. The middle one is half a lobe out, which staggers the hills. */
function roller(core: number, lobe: number, count: number): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  const width = (BAY.halfStrip * 2 - 0.1) / BANDS;
  for (let band = 0; band < BANDS; band++) {
    const z = (band - (BANDS - 1) / 2) * width;
    const turn = band % 2 === 0 ? 0 : Math.PI / count;
    const cam = plate(lobedOutline(core, lobe, count), width - 0.3, { bevel: 0.08 }).rotateZ(turn).translate(0, 0, z);
    // The valleys are sprayed darker, so that the lobes stand out head-on too.
    pieces.push(ink(cam, 'brass', { tone: ({ x, y }) => ((Math.hypot(x, y) - core) / lobe) * 0.5 - 0.3 }));
  }
  // The drum that the cams sit on shows between them as a red band.
  const drum = core - lobe * 0.25;
  pieces.push(ink(turned([[drum, -BAY.halfStrip + 0.2], [drum, BAY.halfStrip - 0.2]], 30).rotateX(Math.PI / 2), 'vermilion'));
  // The end that faces the player: a red dish set into the brass.
  for (const side of [-1, 1]) {
    const face = (g: BufferGeometry) => g.rotateX((side * Math.PI) / 2).translate(0, 0, side * (BAY.halfStrip - 0.12));
    pieces.push(
      ink(face(turned([[core * 0.94, 0], [core * 0.94, 0.05], [core * 0.86, 0.08], [core * 0.78, 0.02], [core * 0.42, 0.02], [core * 0.36, 0.1], [0, 0.12]], 36)), 'vermilion'),
    );
  }
  pieces.push(ink(turned([[0.17, -BAY.rail - 0.3], [0.17, BAY.rail + 0.3]], 14).rotateX(Math.PI / 2), 'bottle'));
  return join(...pieces);
}

/** Cast side frame: legs that spread like a mangle's, a waist at the axle, a neck for the clock. */
function cheek(side: number): BufferGeometry[] {
  const foot = BAY.footing + 0.42;
  const neck = 3.9;
  const right = curve([[1.62, foot], [1.18, 0.35], [0.6, 1.1], [0.5, UPPER.y], [0.36, 2.7], [0.3, neck]], 5);
  const left = [...right].reverse().map(([x, y]) => [-x, y] as [number, number]);
  // The arch between the legs. It opens downward, so it belongs to the outline.
  const arch = curve([[-1.04, foot], [-0.7, 0.3], [0, 0.78], [0.7, 0.3], [1.04, foot]], 5);
  const outline = new Shape([...right, ...left, ...arch].map(([x, y]) => new Vector2(x, y)));
  const z = side * BAY.rail;
  return [
    ink(plate(outline, 0.3, { bevel: 0.07 }).translate(0, 0, z), 'bottle', { tone: (at) => (at.y - 1.2) * 0.13 }),
    ink(block(3.7, 0.44, 0.7, { bevel: 0.08, taper: [0.94, 0.8] }).translate(0, BAY.footing, z), 'bottle', { tone: -0.12 }),
    // Bearing: the one place where something red goes through something green.
    ink(turned([[0.5, 0], [0.5, 0.12], [0.42, 0.19], [0.3, 0.19], [0.26, 0.14], [0.2, 0.14], [0.17, 0.26], [0, 0.28]], 28).rotateX((side * Math.PI) / 2).translate(0, UPPER.y, z + side * 0.14), 'brass'),
    bolts(6, 0.36, 0.045, 0.19).rotateY(side > 0 ? 0 : Math.PI).translate(0, UPPER.y, z + side * 0.14),
    // Hangers that carry the lower roller under the strip.
    ink(plate(curve([[0.52, 0], [0.42, -0.6], [0.3, -1.02], [0, -1.2], [-0.3, -1.02], [-0.42, -0.6], [-0.52, 0]], 3), 0.24, { bevel: 0.05 }).translate(0, BAY.footing + 0.05, z), 'bottle', { tone: -0.1 }),
  ];
}

/** The press on top: a beam, two screws and a stack of leaf springs, as on a mangle. */
function crown(): BufferGeometry[] {
  const y = 3.72;
  const pieces = [
    ink(block(0.62, 0.42, BAY.rail * 2 - 0.1, { bevel: 0.08, taper: [0.78, 1] }).translate(0, y, 0), 'bottle', { tone: 0.12 }),
  ];
  for (const side of [-1, 1]) {
    pieces.push(ink(turned([[0.13, 0], [0.13, 0.5]], 12).translate(0, y + 0.36, side * 1.55), 'brass'));
    pieces.push(ink(turned([[0.3, 0], [0.26, 0.1], [0.16, 0.14]], 18).translate(0, y + 0.4, side * 1.55), 'brass'));
  }
  return pieces;
}

const build: BuildModel = () => {
  // Leaves of the spring get shorter toward the top. They ride on the yoke and bounce.
  const springs = [0, 1, 2].map((i) => {
    const half = 2.05 - i * 0.5;
    const lift = i * 0.085;
    const line = curve([[-half, -0.16 * (half / 2.05) ** 2], [0, 0.06], [half, -0.16 * (half / 2.05) ** 2]], 6);
    const shape = [...line.map(([x, y]) => [x, y + lift] as [number, number]), ...[...line].reverse().map(([x, y]) => [x, y + lift - 0.065] as [number, number])];
    return ink(plate(shape, 0.36, { bevel: 0.012 }).rotateY(Math.PI / 2), i === 1 ? 'brass' : 'vermilion');
  });

  return [
    {
      name: 'frame',
      material: 'solid',
      geometry: join(...cheek(1), ...cheek(-1), ...crown(), ...pegDrumMount(), ...workLamp([0.2, 4.02, 0.9])),
    },
    { name: 'bulb', material: 'solid', geometry: lampBulb() },
    { name: 'upper-roller', material: 'solid', position: new Vector3(0, UPPER.y, 0), geometry: roller(UPPER.core, UPPER.lobe, LOBES) },
    { name: 'lower-roller', material: 'solid', position: new Vector3(0, LOWER.y, 0), geometry: roller(LOWER.core, LOWER.lobe, LOBES) },
    { name: 'spring', material: 'solid', position: new Vector3(0, 3.52, 0), geometry: join(...springs) },
    { name: 'front-screw', material: 'solid', position: new Vector3(0, 4.28, 1.55), geometry: join(...handWheel(0.52)) },
    { name: 'back-screw', material: 'solid', position: new Vector3(0, 4.28, -1.55), geometry: join(...handWheel(0.52)) },
  ];
};

export default build;
