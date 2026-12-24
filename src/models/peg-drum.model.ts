/**
 * The clock face on every machine. It turns one eighth for each section of land, and
 * the hole under the pointer says whether the machine works on that section.
 *
 * Built around its centre, facing +z. Machines leave room for it at PEG_DRUM. The part
 * `peg` is one peg at the drum's centre. The renderer puts a copy in every filled hole,
 * PEG_DRUM.pegRing out from the middle.
 */
import { block, curve, ink, join, turned } from './kit.ts';
import { PEG_DRUM } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => {
  const { radius, pegRing, pegs } = PEG_DRUM;
  const facing = (geometry: ReturnType<typeof turned>) => geometry.rotateX(Math.PI / 2);
  const pieces = [
    // A dark dish, so that a pale peg shows from across the shed.
    ink(facing(turned([[0, 0.02], [radius - 0.1, 0.02], [radius - 0.1, 0.1], [radius - 0.05, 0.14], [radius, 0.1], [radius, -0.08], [0, -0.08]], 40)), 'vermilion'),
    ink(facing(turned([[radius - 0.11, 0.03], [0.2, 0.05], [0, 0.05]], 40)), 'navy'),
    ink(facing(turned([[0.24, 0.04], [0.24, 0.12], [0.16, 0.18], [0, 0.2]], 24)), 'brass'),
  ];
  for (let i = 0; i < pegs; i++) {
    const angle = (i / pegs) * Math.PI * 2;
    // The empty hole: a ring with a darker middle.
    pieces.push(
      ink(
        facing(turned([[0.145, 0.05], [0.13, 0.085], [0.1, 0.085], [0.095, 0.055], [0, 0.055]], 14))
          .translate(Math.sin(angle) * pegRing, Math.cos(angle) * pegRing, 0),
        'navy',
        { tone: 0.35 },
      ),
      // Spokes between the holes, so that the drum is seen to turn.
      ink(block(0.05, 0.2, 0.03, { bevel: 0.01 }).translate(0, 0.27, 0.05).rotateZ(-angle - Math.PI / pegs), 'vermilion'),
    );
  }
  const peg = turned([[0.085, 0], [0.085, 0.14], ...curve([[0.13, 0.15], [0.165, 0.21], [0.13, 0.28], [0, 0.31]], 3)], 16);
  return [
    { name: 'drum', material: 'solid', geometry: join(...pieces) },
    { name: 'peg', material: 'solid', geometry: ink(facing(peg), 'signal') },
  ];
};

export default build;
