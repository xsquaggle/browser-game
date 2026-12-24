/**
 * The clock on every machine. It turns one eighth for each section of land, and the hole
 * under the pointer says whether the machine works on that section.
 *
 * Faces +z, with the middle of its back at the origin. The part `peg` rests in the top
 * hole. The renderer puts a copy in every filled hole.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, turned } from './kit.ts';
import { DRUM_RADIUS } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

const PEGS = 8;
const PEG_RING = 0.545;

const facing = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

const build: BuildModel = () => {
  const r = DRUM_RADIUS;
  const pieces = [
    // A dark dish in a red rim, so that a pale peg shows from across the shed.
    ink(facing(turned([[0, 0], [r, 0], [r, 0.17], [r - 0.05, 0.21], [r - 0.1, 0.17], [r - 0.1, 0.1], [0, 0.1]], 40)), 'vermilion'),
    ink(facing(turned([[r - 0.11, 0.105], [0.2, 0.125], [0, 0.125]], 40)), 'navy'),
    ink(facing(turned([[0.22, 0.12], [0.22, 0.2], [0.15, 0.26], [0, 0.28]], 24)), 'brass'),
  ];
  for (let i = 0; i < PEGS; i++) {
    const angle = (i / PEGS) * Math.PI * 2;
    pieces.push(
      // The empty hole: a ring with a darker middle.
      ink(facing(turned([[0.14, 0.12], [0.125, 0.155], [0.095, 0.155], [0.09, 0.13], [0, 0.13]], 14)).translate(Math.sin(angle) * PEG_RING, Math.cos(angle) * PEG_RING, 0), 'navy', { tone: 0.35 }),
      // Spokes between the holes, so that the drum is seen to turn.
      ink(block(0.05, 0.18, 0.03, { bevel: 0.01 }).translate(0, 0.25, 0.13).rotateZ(-angle - Math.PI / PEGS), 'vermilion'),
    );
  }
  const peg = turned([[0.08, 0], [0.08, 0.14], ...curve([[0.125, 0.15], [0.16, 0.21], [0.125, 0.28], [0, 0.31]], 3)], 16);
  return {
    class: 'fixture',
    parts: [
      { name: 'drum', material: 'solid', geometry: join(...pieces) },
      { name: 'peg', material: 'solid', parent: 'drum', position: new Vector3(0, PEG_RING, 0.13), castsShadow: false, geometry: ink(facing(peg), 'signal') },
    ],
  };
};

export default build;
