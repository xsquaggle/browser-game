/** What travels on the rack. Every piece stands on y = 0, is centred, and is as deep as the rack. */
import { Shape, SphereGeometry } from 'three';
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { around, block, crease, curve, ink, join, plate, rod, turned } from '../kit.ts';
import { loft, oval } from './loft.ts';

const DEPTH = 0.3;

function roundedBox(width: number, height: number, round: number): Shape {
  const [x, r] = [width / 2, round];
  return new Shape()
    .moveTo(-x + r, 0).lineTo(x - r, 0).absarc(x - r, r, r, -Math.PI / 2, 0, false)
    .lineTo(x, height - r).absarc(x - r, height - r, r, 0, Math.PI / 2, false)
    .lineTo(-x + r, height).absarc(-x + r, height - r, r, Math.PI / 2, Math.PI, false)
    .lineTo(-x, r).absarc(-x + r, r, r, Math.PI, Math.PI * 1.5, false);
}

/** A case with a handle and two straps. */
export function suitcase(width: number, height: number, name: InkName, strap: InkName = 'plum'): BufferGeometry {
  return join(
    ink(plate(roundedBox(width, height, 0.07), DEPTH, { bevel: 0.035, steps: 2 }), name),
    ...[-0.27, 0.27].map((at) => ink(plate(roundedBox(0.055, height + 0.02, 0.02), DEPTH + 0.02, { bevel: 0, steps: 1 }).translate(width * at, -0.01, 0), strap)),
    ink(rod([[-0.1, height - 0.01, 0], [-0.08, height + 0.05, 0], [0.08, height + 0.05, 0], [0.1, height - 0.01, 0]], 0.02, { bend: true, sides: 6, steps: 8 }), strap),
  );
}

/** A round box for a hat, with a lid and a ribbon. */
export function hatbox(radius: number, height: number, name: InkName, ribbon: InkName): BufferGeometry {
  return join(
    ink(turned([[0, 0], [radius, 0], [radius, height * 0.72]], 24), name),
    ink(turned([[radius + 0.018, height * 0.68], [radius + 0.018, height - 0.02], [radius, height], [0, height]], 24), ribbon),
    ...[-1, 1].map((side) => ink(crease(new SphereGeometry(0.06, 10, 6).scale(1.1, 0.5, 0.6), Math.PI).rotateZ(side * 0.35).translate(side * 0.06, height + 0.03, 0), name)),
  );
}

/** A cello case, lying on its side with its neck to the right. The one outline on the rack that is nobody's guess. */
export function celloCase(name: InkName): BufferGeometry {
  const half = curve([[-0.68, 0], [-0.62, 0.15], [-0.45, 0.185], [-0.27, 0.12], [-0.1, 0.15], [0.05, 0.125], [0.16, 0.05], [0.48, 0.042], [0.52, 0.07], [0.66, 0.065], [0.69, 0]], 5);
  const outline = [...half, ...[...half].reverse().slice(1, -1).map(([x, y]) => [x, -y] as [number, number])].reverse();
  return join(
    ink(plate(outline, 0.24, { bevel: 0.045 }).translate(0, 0.19, 0), name),
    ink(rod([[-0.3, 0.33, 0], [-0.27, 0.385, 0], [-0.11, 0.385, 0], [-0.08, 0.33, 0]], 0.022, { bend: true, sides: 6, steps: 6 }), 'plum'),
  );
}

/** A soft bag that sags, with a brass mouth. */
export function carpetBag(name: InkName): BufferGeometry {
  const rows = [[0, 0.24, 0.12], [0.05, 0.27, 0.145], [0.13, 0.26, 0.14], [0.2, 0.22, 0.1], [0.25, 0.2, 0.035]] as const;
  return join(
    ink(loft(rows.map(([y, x, z]) => oval(y, x, z, 18, [0, 0], 2.6))), name),
    ink(block(0.4, 0.035, 0.075, { bevel: 0.012 }).translate(0, 0.24, 0), 'brass'),
    ink(rod([[-0.12, 0.26, 0], [-0.09, 0.36, 0], [0.09, 0.36, 0], [0.12, 0.26, 0]], 0.018, { bend: true, sides: 6, steps: 8 }), 'plum'),
  );
}

/** Somebody has brought the canary. */
export function birdcage(): BufferGeometry {
  const profile = curve([[0.15, 0.04], [0.155, 0.17], [0.12, 0.27], [0, 0.32]], 2);
  return join(
    ink(turned([[0, 0], [0.17, 0], [0.17, 0.045], [0, 0.045]], 20), 'brass'),
    ...around(9, () => rod(profile.map(([r, y]) => [r, y, 0] as const), 0.012, { sides: 3 })).map((bar) => ink(bar, 'brass')),
    ink(turned([[0.158, 0.155], [0.168, 0.165], [0.158, 0.175]], 18), 'brass'),
    ink(rod([[0, 0.31, 0], [0.03, 0.345, 0], [0, 0.375, 0], [-0.03, 0.345, 0], [0, 0.31, 0]], 0.01, { bend: true, sides: 5, steps: 10 }), 'brass'),
    ink(crease(new SphereGeometry(0.055, 10, 8).scale(1.25, 1, 0.8), Math.PI).rotateZ(0.5).translate(0, 0.14, 0), 'wheat'),
    ink(crease(new SphereGeometry(0.034, 8, 6), Math.PI).translate(0.045, 0.2, 0), 'wheat'),
  );
}

/** A blanket rolled up in two straps, seen from its end as a spiral. */
export function blanketRoll(width: number, name: InkName, edge: InkName): BufferGeometry {
  return join(
    ink(turned([[0, 0], [0.1, 0], [0.12, 0.02], [0.12, width - 0.02], [0.1, width], [0, width]], 18).rotateZ(Math.PI / 2).translate(width / 2, 0.12, 0), name),
    ...[0.2, 0.8].map((at) => ink(turned([[0.118, -0.03], [0.13, -0.025], [0.13, 0.025], [0.118, 0.03]], 18).rotateZ(Math.PI / 2).translate((at - 0.5) * width, 0.12, 0), edge)),
  );
}

/** A luggage label on a string, hanging from y = 0. */
export function label(name: InkName = 'paper'): BufferGeometry {
  return join(
    ink(rod([[0, 0, 0], [0, -0.06, 0]], 0.006, { sides: 4 }), 'plum'),
    ink(plate([[-0.045, -0.2], [0.045, -0.2], [0.045, -0.08], [0.02, -0.05], [-0.02, -0.05], [-0.045, -0.08]], 0.014, { bevel: 0.003 }), name),
  );
}
