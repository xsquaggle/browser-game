/**
 * The crane that brings the machines: a carriage on the arcade's upper edge, an arm that reaches
 * out over the stage, and one enormous hook. A machine hangs from it by `sling`, a model of its own,
 * so that the hook can also come back alone.
 *
 * The origin is on the strip in the middle of a bay of the stage. All heights count from there.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, rod, turned } from './kit.ts';
import { arc, slab, span } from './parts/ironwork.ts';
import { CRANE } from './parts/crane-measures.ts';
import { SHED } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const { rail, arm, eye } = CRANE;
const BACK = SHED.columns;

/** Two trusses side by side, deep at the back and thin at the tip. */
function reach(): BufferGeometry[] {
  const pieces: BufferGeometry[] = [];
  const [from, to] = [BACK - 2.2, 1.5];
  const depth = (z: number) => 0.5 + ((to - z) / (to - from)) * 1.7;
  const steps = 9;
  for (const x of [-0.8, 0.8]) {
    pieces.push(
      ink(span([x - 0.14, arm - 0.16, from], [x + 0.14, arm + 0.16, to]), 'vermilion', { tone: -0.1 }),
      ink(rod([[x, arm - depth(from), from], [x, arm - depth(to), to]], 0.17, { sides: 4 }), 'vermilion', { tone: -0.1 }),
    );
    for (let i = 0; i < steps; i++) {
      const [z0, z1] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
      pieces.push(ink(rod([[x, arm - depth(z0), z0], [x, arm, (z0 + z1) / 2], [x, arm - depth(z1), z1]], 0.1, { sides: 4 }), 'vermilion', { tone: -0.3 }));
    }
  }
  for (const z of [from, (from + to) / 2, to]) pieces.push(ink(span([-0.9, arm - 0.12, z - 0.12], [0.9, arm + 0.12, z + 0.12]), 'vermilion', { tone: -0.2 }));
  return pieces;
}

/** What rolls along the rail, with a weight at the back that balances the machine. */
function carriage(): BufferGeometry[] {
  const pieces = [
    ink(block(4.6, 0.7, 2.6, { bevel: 0.12 }).translate(0, rail + 0.75, BACK), 'vermilion', { tone: -0.1 }),
    ink(block(2.6, 2.4, 2, { bevel: 0.2 }).translate(0, arm - 1.9, BACK - 2.9), 'bottle'),
    ink(slab(4.8, 0.24, 0.3).translate(0, rail, BACK), 'brass'),
  ];
  for (const x of [-1.6, 1.6]) pieces.push(ink(turned([[0.62, -0.2], [0.62, 0.2], [0.44, 0.26], [0.16, 0.26], [0.16, 0.4], [0, 0.4]], 20).rotateX(Math.PI / 2).translate(x, rail + 0.62, BACK + 1.2), 'brass', { tone: 0.32 }));
  // The winch.
  pieces.push(ink(turned([[0.75, -0.8], [0.75, -0.66], [0.5, -0.62], [0.5, 0.62], [0.75, 0.66], [0.75, 0.8], [0, 0.8]], 20).rotateZ(Math.PI / 2).translate(0, arm + 0.85, BACK + 1.4), 'timber'));
  pieces.push(ink(rod([[0, arm + 1.3, BACK + 1.4], [0, arm + 0.55, 0]], 0.06, { sides: 5 }), 'plum'));
  return pieces;
}

function sheave(radius: number, y: number, z: number): BufferGeometry {
  return ink(turned([[radius, -0.16], [radius * 0.86, -0.05], [radius * 0.86, 0.05], [radius, 0.16], [radius * 0.3, 0.2], [radius * 0.24, 0.32], [0, 0.32]], 24).rotateX(Math.PI / 2).translate(0, y, z), 'brass', { tone: 0.12 });
}

/** The hook seen from the front, with the inside of its curve at the origin, so that the sling hangs there. */
function hook(): BufferGeometry[] {
  const outer = curve([[0.34, 2.05], [0.36, 1.5], [0.2, 1.15], [0.62, 0.86], [1.02, 0.3], [0.94, -0.42], [0.42, -0.94], [-0.28, -0.98], [-0.86, -0.56], [-1.06, 0.12], [-1.0, 0.6]], 5);
  const inner = curve([[-0.72, 0.16], [-0.5, -0.26], [-0.12, -0.42], [0.28, -0.24], [0.42, 0.16], [0.22, 0.6], [-0.2, 0.84], [-0.36, 1.2], [-0.34, 2.05]], 5);
  const body = plate([...outer, ...inner].reverse(), 0.6, { bevel: 0.16 });
  return [
    ink(body, 'vermilion', { tone: 0.12 }),
    // The block: two cheeks with a wheel between them.
    ink(turned([[0.52, 1.95], [0.6, 2.05], [0.6, 2.3], [0.42, 2.42], [0, 2.42]], 16), 'brass', { tone: 0.12 }),
    ...[-0.3, 0.3].map((z) => ink(plate([[0.42, 2.3], ...arc(0, 3.3, 0.72, -20, 200, 14), [-0.42, 2.3]] as [number, number][], 0.16, { bevel: 0.05 }).translate(0, 0, z), 'vermilion', { tone: 0.12 })),
    sheave(0.62, 3.3, 0),
    ink(turned([[0.2, -0.5], [0.2, 0.5], [0, 0.56]], 14).rotateX(Math.PI / 2).translate(0, 3.3, 0), 'brass', { tone: 0.12 }),
  ];
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'arm', material: 'solid', castsShadow: false, geometry: join(...reach(), ...carriage(), sheave(0.75, arm, 0)) },
    { name: 'hook', material: 'solid', position: new Vector3(0, eye, 0), geometry: join(...hook()) },
    // Two ropes of one metre, hanging from the arm. The animation makes them as long as they have to be.
    { name: 'ropes', material: 'solid', castsShadow: false, position: new Vector3(0, arm, 0), geometry: join(...[-0.6, 0.6].map((x) => ink(rod([[x, 0, 0], [x, -1, 0]], 0.06, { sides: 6 }), 'timber'))) },
  ],
});

export default build;
