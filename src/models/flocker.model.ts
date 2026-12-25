/**
 * Flocker: a peal of brass bells that drops onto bare hills and rings grass out of them.
 *
 * What the silhouette says: a bell in an A-frame, too big for it, with grass in its mouth and the
 * red ball of the clapper below. No single bell can be as wide as the strip and still look like
 * one, so there are three, one for each row of hills. From the front the largest hides the others.
 * At rest they are folded up under the ridge, and to work a red lazy tongs punches them down.
 */
import { BufferAttribute, BufferGeometry, Shape, SphereGeometry, Vector2, Vector3 } from 'three';
import { TONGS } from '../techart/animations/flocker.animation.ts';
import { block, crease, curve, ink, join, plate, turned } from './kit.ts';
import { RAIL } from './measures.ts';
import { bolts, lampNeck, pegDrumMount, sill } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

interface Bell {
  /** Its middle across the strip, the radius of its mouth, and its height. */
  z: number;
  mouth: number;
  tall: number;
  /** How much longer it is along the strip than across it. */
  along: number;
}
/**
 * From the back to the front. Together the three mouths are as wide as the strip. The front one is
 * stretched, so that its lip shows on both sides of the frame to someone who stands before it.
 */
const BELLS: readonly Bell[] = [
  { z: -2.18, mouth: 0.8, tall: 1.34, along: 1.08 },
  { z: -0.39, mouth: 0.95, tall: 1.57, along: 1.08 },
  { z: 1.76, mouth: 1.14, tall: 1.86, along: 1.27 },
];
/** Outside and inside alike, or light leaks between them into the shadow. */
const SIDES = 28;
/** From the pin that the yoke hangs on: down to the crown of the bells, and to where the clappers swing. */
const CROWN = -0.06;
const CLAPPER = -0.5;
/** The two crosses of the tongs stand over the first and the last bell, so that nothing hangs on a free end. */
const CROSSES = [BELLS[0]!.z, BELLS[2]!.z];
const TUFTS = 16;

/** Moves something built around a bell's own axis into its place. */
const hang = (geometry: BufferGeometry, { z, along }: Bell) => geometry.scale(along, 1, 1).translate(0, 0, z);

function bell(size: Bell): BufferGeometry[] {
  const { mouth, tall } = size;
  const lip = CROWN - tall;
  const at = (radius: number, up: number): [number, number] => [radius * mouth, lip + up * tall];
  const outside = [
    at(0.86, 0), at(0.97, 0.012), at(1, 0.055), at(0.955, 0.105),
    ...curve([at(0.945, 0.11), at(0.7, 0.25), at(0.54, 0.48), at(0.48, 0.7)], 3),
    // One raised band, where the waist meets the shoulder.
    at(0.53, 0.72), at(0.53, 0.76), at(0.47, 0.78),
    ...curve([at(0.47, 0.79), at(0.42, 0.91), at(0.27, 0.985), at(0, 1)], 2),
  ];
  // From the top down, so that it faces inwards.
  const inside = [at(0, 0.88), at(0.37, 0.78), at(0.45, 0.5), at(0.66, 0.18), at(0.86, 0)];
  return [
    ink(hang(turned(outside, SIDES), size), 'brass', { tone: ({ y }) => ((y - lip) / tall - 0.35) * 0.3 }),
    ink(hang(turned(inside, SIDES), size), 'plum'),
  ];
}

/** An even fringe of tufts in the mouth, of which only the tips show. They slide up into the bell. */
function grass({ z, mouth, tall, along }: Bell): BufferGeometry {
  const positions: number[] = [];
  const point = (turn: number, radius: number, down: number) => {
    const angle = (turn / TUFTS) * Math.PI * 2;
    positions.push(Math.sin(angle) * radius * mouth * along, CROWN - tall - down, Math.cos(angle) * radius * mouth + z);
  };
  // Three blades to a tuft, spread like a hand.
  const blades = [[-0.42, 0.11], [0.02, 0.17], [0.4, 0.12]] as const;
  for (let tuft = 0; tuft < TUFTS; tuft++) {
    for (const [i, [lean, down]] of blades.entries()) {
      const root = tuft + (i - 1) * 0.2;
      point(root - 0.26, 0.7, -0.06);
      point(tuft + lean, 0.95, down);
      point(root + 0.26, 0.7, -0.06);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return ink(geometry, 'lime', { tone: 0.45 });
}

function clapper({ z, mouth, tall }: Bell): BufferGeometry[] {
  const ball = CROWN - tall - CLAPPER - 0.03;
  return [
    ink(turned([[0.075, ball], [0.05, 0]], 8).translate(0, 0, z), 'vermilion'),
    ink(crease(new SphereGeometry(mouth * 0.24, 16, 10), Math.PI).translate(0, ball, z), 'vermilion'),
  ];
}

/** One bar of each cross, turning about the middle, where a brass pin holds it to the other. */
function bars(side: 1 | -1): BufferGeometry {
  const half = TONGS.bar / 2;
  const outline = new Shape();
  outline.absarc(half, 0, 0.12, -Math.PI / 2, Math.PI / 2, false);
  outline.absarc(-half, 0, 0.12, Math.PI / 2, Math.PI * 1.5, false);
  const pieces = CROSSES.map((z) => ink(plate(outline.clone(), 0.13, { bevel: 0.03, steps: 6 }).translate(0, 0, z + side * 0.075), 'vermilion'));
  if (side > 0) pieces.push(...CROSSES.map((z) => ink(turned([[0, -0.24], [0.05, -0.24], [0.1, -0.2], [0.1, 0.2], [0.05, 0.24], [0, 0.24]], 12).rotateX(Math.PI / 2).translate(0, 0, z), 'brass')));
  return join(...pieces);
}

/** One side of the A: two legs that run up into a pointed arch. */
function trestle(side: 1 | -1): BufferGeometry[] {
  const foot = RAIL.foot + 0.4;
  const outer = curve([[1.84, foot], [1.46, 1.1], [0.98, 2.5], [0.56, 3.7], [0.42, 4.42]], 5);
  const inner = curve([[1.36, foot], [1.05, 1.1], [0.62, 2.4], [0.3, 3.05], [0, 3.25]], 5);
  const mirrored = (points: [number, number][]) => points.map(([x, y]) => [-x, y] as [number, number]);
  const outline = [...outer, ...mirrored(outer).reverse(), ...mirrored(inner), ...[...inner].reverse().slice(1)];
  const z = side * RAIL.z;
  return [
    ink(plate(new Shape(outline.map(([x, y]) => new Vector2(x, y))), 0.36, { bevel: 0.09 }).translate(0, 0, z), 'bottle', { tone: ({ y }) => (y - 1.6) * 0.12 }),
    sill(side),
    ...[-1.58, 1.58].map((x) => bolts(3, 0.12, 0.05, 0.18).rotateY(side > 0 ? 0 : Math.PI).translate(x, 0.02, z)),
  ];
}

const build: BuildModel = () => {
  const folded = Math.asin((TONGS.top - TONGS.hung) / TONGS.bar);
  const middle = new Vector3(0, (TONGS.top + TONGS.hung) / 2, 0);
  return {
    class: 'machine',
    parts: [
      {
        name: 'frame',
        material: 'solid',
        geometry: join(
          ...trestle(1), ...trestle(-1),
          ...pegDrumMount(),
          ink(block(0.46, 0.27, RAIL.z * 2 + 0.5, { bevel: 0.08 }).translate(0, 4.33, 0), 'bottle', { tone: 0.12 }),
          // The rails in which the upper ends of the tongs slide.
          ...CROSSES.map((z) => ink(block(1.98, 0.2, 0.46, { bevel: 0.05, taper: [0.88, 1] }).translate(0, 4.3, z), 'bottle', { tone: 0.05 })),
          lampNeck([0.1, 4.46, 1.2]),
        ),
      },
      {
        name: 'bells',
        material: 'solid',
        position: new Vector3(0, TONGS.hung, 0),
        geometry: join(
          ...BELLS.flatMap(bell),
          // The yoke, and across it the rails in which the lower ends of the tongs slide.
          ink(block(0.4, 0.2, 5, { bevel: 0.06 }).translate(0, -0.12, -0.2), 'vermilion'),
          ...CROSSES.map((z) => ink(block(1.98, 0.14, 0.42, { bevel: 0.04 }).translate(0, -0.1, z), 'vermilion')),
        ),
      },
      { name: 'grass', material: 'solid', parent: 'bells', castsShadow: false, geometry: join(...BELLS.map(grass)) },
      { name: 'clappers', material: 'solid', parent: 'bells', position: new Vector3(0, CLAPPER, 0), geometry: join(...BELLS.flatMap(clapper)) },
      { name: 'tongs-a', material: 'solid', position: middle, geometry: bars(1).rotateZ(folded) },
      { name: 'tongs-b', material: 'solid', position: middle.clone(), geometry: bars(-1).rotateZ(-folded) },
    ],
  };
};

export default build;
