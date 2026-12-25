/**
 * Crimper: a four-lobed roller that comes down on flat ground and leaves it in hills.
 *
 * What the silhouette says: one big flower in a green gateway, and the lobes are the shape
 * of the hills. At rest two red arms hold the roller up, 2.1 m over the bare strip, which clears
 * whatever stands on flat ground. To work they swing it down. The benchmark for all machines,
 * see docs/art-bible.md.
 */
import { Shape, Vector2, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { RAIL, STRIP_WIDTH } from './measures.ts';
import { axleCap, bolts, lampBeam, pegDrumMount, sill } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

const LOBES = 4;
const ROWS = 3;
const UPPER = { core: 0.8, lobe: 0.45 };
const LOWER = { y: -1.32, core: 0.62, lobe: 0.2 };
/** Where the arms turn, and where they hold the roller at rest, seen from there. */
const PIVOT = new Vector3(-1.62, 2.35, 0);
const HELD = new Vector3(1.62, 1.0, 0);

/** A lobed disc with one lobe pointing down. The tops are broad and the valleys narrow, as hills are. */
function lobed(core: number, lobe: number): Shape {
  const steps = LOBES * 10;
  return new Shape(
    Array.from({ length: steps }, (_, i) => {
      const angle = (i / steps) * Math.PI * 2;
      const radius = core + lobe * (0.5 + 0.5 * Math.cos(angle * LOBES)) ** 0.72;
      return new Vector2(Math.sin(angle) * radius, -Math.cos(angle) * radius);
    }),
  );
}

/** Three lobed cams on one red drum. The middle one is half a lobe out, which staggers the hills. */
function roller({ core, lobe }: { core: number; lobe: number }): BufferGeometry {
  const pitch = (STRIP_WIDTH - 0.1) / ROWS;
  const pieces = Array.from({ length: ROWS }, (_, row) => {
    const cam = plate(lobed(core, lobe), pitch - 0.26, { bevel: 0.08 }).rotateZ(row % 2 === 0 ? 0 : Math.PI / LOBES);
    // The valleys are sprayed darker, so that the lobes stand out head-on too.
    return ink(cam.translate(0, 0, (row - 1) * pitch), 'brass', { tone: ({ x, y }) => ((Math.hypot(x, y) - core) / lobe) * 0.6 - 0.35 });
  });
  const drum = core - lobe * 0.3;
  const reach = STRIP_WIDTH / 2 - 0.3;
  pieces.push(ink(turned([[drum, -reach], [drum, reach]], 28).rotateX(Math.PI / 2), 'vermilion'));
  for (const side of [-1, 1]) {
    // The end that faces the player: a red dish with a raised rim, and four holes for lightness.
    const dish = [[core * 0.9, 0], [core * 0.9, 0.05], [core * 0.82, 0.08], [core * 0.76, 0.02], [core * 0.44, 0.02], [core * 0.38, 0.09], [0, 0.09]] as const;
    pieces.push(ink(turned(dish, 32).rotateX((side * Math.PI) / 2).translate(0, 0, side * (STRIP_WIDTH / 2 - 0.19)), 'vermilion'));
  }
  pieces.push(ink(turned([[0.13, -RAIL.z + 0.1], [0.13, RAIL.z - 0.1]], 14).rotateX(Math.PI / 2), 'bottle'));
  return join(...pieces);
}

/** The gateway on each side: broad legs that run into a round arch. */
function gateway(side: 1 | -1): BufferGeometry[] {
  const foot = RAIL.foot + 0.4;
  const outer = curve([[1.86, foot], [1.82, 2], [1.76, 3.35], [1.52, 4.0], [0.95, 4.35], [0, 4.44]], 5);
  const inner = curve([[1.24, foot], [1.3, 2], [1.24, 2.95], [0.98, 3.52], [0.5, 3.8], [0, 3.86]], 5);
  const mirrored = (points: [number, number][]) => points.map(([x, y]) => [-x, y] as [number, number]);
  // Up the right side and down the left, then back through the arch the other way.
  const outline = [...outer, ...mirrored(outer).reverse().slice(1), ...mirrored(inner), ...[...inner].reverse().slice(1)];
  const z = side * RAIL.z;
  return [
    ink(plate(new Shape(outline.map(([x, y]) => new Vector2(x, y))), 0.36, { bevel: 0.09 }).translate(0, 0, z), 'bottle', { tone: ({ y }) => (y - 1.6) * 0.12 }),
    sill(side),
    // A post behind the clock carries it, and bolts show what is fixed to what.
    ink(block(0.34, 1.25, 0.2, { bevel: 0.05 }).translate(0, 2.98, z), 'bottle', { tone: 0.05 }),
    axleCap(0.3, side).translate(PIVOT.x, PIVOT.y, z + side * 0.17),
    ...[-1.62, 1.62].map((x) => bolts(3, 0.13, 0.05, 0.18).rotateY(side > 0 ? 0 : Math.PI).translate(x, 0.25, z)),
    // A hanger that carries the lower roller under the strip.
    ink(plate(curve([[0.62, 0], [0.5, -0.4], [0.32, -0.78], [0, -0.94], [-0.32, -0.78], [-0.5, -0.4], [-0.62, 0]], 3), 0.22, { bevel: 0.05 }).translate(0, RAIL.foot + 0.05, z), 'bottle', { tone: -0.1 }),
    axleCap(0.2, side).translate(0, LOWER.y, z + side * 0.1),
  ];
}

/** Both arms with the cross tube that makes them move as one. Turns around the pivot. */
function arms(): BufferGeometry {
  const length = Math.hypot(HELD.x, HELD.y);
  const angle = Math.atan2(HELD.y, HELD.x);
  const top = curve([[0, 0.24], [length * 0.5, 0.15], [length, 0.3]], 6);
  const outline = [...top, ...curve([[length, 0.3], [length + 0.3, 0], [length, -0.3]], 5).slice(1, -1), ...[...top].reverse().map(([x, y]) => [x, -y] as [number, number]), ...curve([[0, -0.24], [-0.24, 0], [0, 0.24]], 5).slice(1, -1)];
  return join(
    ...([-1, 1] as const).flatMap((side) => {
      const z = side * (RAIL.z - 0.31);
      return [
        ink(plate(outline, 0.18, { bevel: 0.04 }).rotateZ(angle).translate(0, 0, z), 'vermilion'),
        axleCap(0.24, side).translate(HELD.x, HELD.y, z + side * 0.07),
      ];
    }),
    ink(turned([[0.12, -RAIL.z + 0.2], [0.12, RAIL.z - 0.2]], 12).rotateX(Math.PI / 2), 'vermilion'),
  );
}

const build: BuildModel = () => ({
  class: 'machine',
  firstLook: { turn: 28 },
  parts: [
    {
      name: 'frame',
      material: 'solid',
      geometry: join(
        ...gateway(1),
        ...gateway(-1),
        ...pegDrumMount(),
        lampBeam(),
        // Its twin on the other side squares the frame and stops the arms.
        lampBeam().rotateY(Math.PI),
      ),
    },
    { name: 'arms', material: 'solid', position: PIVOT, geometry: arms() },
    { name: 'upper-roller', material: 'solid', parent: 'arms', position: HELD, geometry: roller(UPPER) },
    { name: 'lower-roller', material: 'solid', position: new Vector3(0, LOWER.y, 0), geometry: roller(LOWER) },
  ],
});

export default build;
