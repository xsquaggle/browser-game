/**
 * Shepherd: a giant crook that takes a sheep out of the air and sets it down on the land.
 *
 * What the silhouette says: a crook with a ball on its short end, over a low table, and a sheep
 * in its sling. The crook slides along the shaft to wherever the next sheep belongs, tips over,
 * and opens the two halves of the sling. The lamp hangs from a small crook of its own.
 */
import { Euler, SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, curve, ink, join, plate, turned } from './kit.ts';
import { FITTINGS, RAIL } from './measures.ts';
import { axleCap, bolts, horn, pegDrumMount, sill } from './parts/machine-parts.ts';
import sheep from './sheep.model.ts';
import type { BuildModel } from './types.ts';

/** Top of the table. */
const TABLE = 1.86;
/** The shaft that the crook slides and turns on. */
const PIVOT = new Vector3(-0.9, 2.46, 0);
/** The eye at the tip of the crook, seen from the shaft. The sling hangs from it. */
const EYE = new Vector3(1.34, 0.68, 0);
/** From the eye down to the feet of the sheep. */
const DROP = 1.08;
/** The sheep hangs turned a little toward the audience. */
const TURNED = new Euler(0, -0.5, 0);

/** A low table on each side: a thick top that overhangs two splayed legs. */
function table(side: 1 | -1): BufferGeometry[] {
  const foot = RAIL.foot + 0.4;
  const z = side * RAIL.z;
  const half = curve([[1.14, foot], [1.0, 0.6], [0.8, 1.1], [0.42, 1.38], [0, 1.44]], 5);
  const mirrored = half.map(([x, y]) => [-x, y] as [number, number]);
  const outline = [[1.76, foot], [1.4, TABLE - 0.2], [-1.4, TABLE - 0.2], [-1.76, foot], ...mirrored, ...[...half].reverse().slice(1)] as [number, number][];
  return [
    ink(plate(outline, 0.36, { bevel: 0.09 }).translate(0, 0, z), 'bottle', { tone: ({ y }) => (y - 0.8) * 0.16 }),
    ink(block(3.72, 0.3, 0.8, { bevel: 0.08 }).translate(0, TABLE - 0.24, z), 'bottle', { tone: 0.12 }),
    sill(side),
    ...[-1.45, 1.45].map((x) => bolts(3, 0.13, 0.05, 0.18).rotateY(side > 0 ? 0 : Math.PI).translate(x, 0.2, z)),
    // The bearing that carries the shaft.
    ink(plate(curve([[-0.56, 0], [-0.42, 0.3], [-0.38, 0.66], [0, 1.0], [0.38, 0.66], [0.42, 0.3], [0.56, 0]], 4), 0.36, { bevel: 0.07 }).translate(PIVOT.x, TABLE + 0.02, z), 'bottle', { tone: 0.05 }),
    axleCap(0.29, side).translate(PIVOT.x, PIVOT.y, z + side * 0.17),
  ];
}

/** The post behind the peg drum, the bracket of the lamp, and the shaft across the strip. */
function fittings(): BufferGeometry[] {
  const lamp = FITTINGS['work-lamp'];
  const top = lamp.y + 0.62;
  return [
    ink(block(0.42, 2.4, 0.26, { bevel: 0.06, taper: [0.8, 1] }).translate(0, TABLE, RAIL.z), 'bottle', { tone: 0.05 }),
    // From behind, so that it never crosses in front of the crook.
    ink(horn([[lamp.x, TABLE - 0.1, -RAIL.z], [lamp.x, 2.9, -RAIL.z], [lamp.x, top - 0.25, -RAIL.z + 0.12], [lamp.x, top, -RAIL.z + 0.7], [lamp.x, top, -1.2], [lamp.x, top, lamp.z - 0.35], [lamp.x, top - 0.1, lamp.z - 0.05], [lamp.x, lamp.y + 0.36, lamp.z]], (t) => [0.17 - t * 0.07, 0.17 - t * 0.07], { flat: [1, 0, 0], sides: 10, steps: 30 }), 'bottle', { tone: 0.12 }),
    ink(turned([[0.13, 0], [0.13, 6.7]], 14).rotateX(Math.PI / 2).translate(PIVOT.x, PIVOT.y, -3.35), 'bottle', { tone: 0.15 }),
  ];
}

/** The crook, with its weight. It lies in the plane of the strip's travel, seen from the audience. */
function crook(): BufferGeometry {
  const at = (x: number, y: number): [number, number, number] => [x - PIVOT.x, y - PIVOT.y, 0];
  const points = [at(-1.42, 2.4), at(-0.9, 2.46), at(-0.52, 2.8), at(-0.3, 3.3), at(-0.2, 3.76), at(-0.03, 4.15), at(0.34, 4.31), at(0.71, 4.15), at(0.87, 3.76), at(0.84, 3.56)];
  const tip = [at(0.86, 3.64), at(0.77, 3.42), at(0.56, 3.28), at(0.36, 3.27), at(0.2, 3.38)];
  return join(
    ink(horn(points, (t) => [0.32 - 0.1 * t, 0.42 - 0.17 * t], { sides: 16, steps: 44 }), 'vermilion'),
    ink(crease(new SphereGeometry(0.45, 22, 14), Math.PI).translate(-1.53 - PIVOT.x, 2.38 - PIVOT.y, 0), 'vermilion', { tone: 0.05 }),
    // The sleeve that slides on the shaft.
    ink(turned([[0.2, -0.66], [0.36, -0.66], [0.41, -0.6], [0.41, -0.46], [0.34, -0.42], [0.34, 0.42], [0.41, 0.46], [0.41, 0.6], [0.36, 0.66], [0.2, 0.66]], 24).rotateX(Math.PI / 2), 'brass'),
    // A brass shoe on the tip, flicked up at the end as on any crook. The sling hangs from it.
    ink(horn(tip, (t) => [0.25 - 0.08 * t, 0.28 - 0.09 * t], { sides: 16, steps: 14 }), 'brass'),
  );
}

/** The swivel under the tip. Everything below it hangs straight, however the crook leans. */
const swivel = (): BufferGeometry => ink(turned([[0, -0.2], [0.1, -0.19], [0.14, -0.12], [0.1, -0.05], [0.07, 0], [0.07, 0.1]], 14), 'brass');

/** Half the sling: a broad brass band from the swivel round the sheep's side to under its belly. */
function band(side: 1 | -1): BufferGeometry {
  const out = curve([[0, 0.06], [0.2, -0.02], [0.41, -0.28], [0.45, -0.6], [0.33, -0.88], [0.02, -0.98]], 5);
  const inner = curve([[0.02, -0.87], [0.26, -0.79], [0.35, -0.58], [0.31, -0.33], [0.15, -0.13], [0, -0.06]], 5);
  const flat = plate([...out, ...inner], 0.3, { bevel: 0.03 }).rotateY(-Math.PI / 2);
  return ink(side > 0 ? flat : flat.rotateY(Math.PI), 'brass');
}

const build: BuildModel = () => ({
  class: 'machine',
  parts: [
    { name: 'frame', material: 'solid', geometry: join(...table(1), ...table(-1), ...fittings(), ...pegDrumMount()) },
    { name: 'crook', material: 'solid', position: PIVOT, geometry: crook() },
    { name: 'sling', material: 'solid', parent: 'crook', position: EYE, geometry: swivel() },
    { name: 'band-front', material: 'solid', parent: 'sling', position: new Vector3(0, -0.06, 0), rotation: TURNED, geometry: band(1) },
    { name: 'band-back', material: 'solid', parent: 'sling', position: new Vector3(0, -0.06, 0), rotation: TURNED, geometry: band(-1) },
    { name: 'sheep', material: 'solid', parent: 'sling', position: new Vector3(0, -DROP, 0), rotation: TURNED, geometry: sheep().parts[0].geometry },
  ],
});

export default build;
