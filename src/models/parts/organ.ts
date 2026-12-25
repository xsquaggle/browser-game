/**
 * The case of the steam organ, with a socket for each of its five boilers, a warm fire and one big dial. Around the pipes goes
 * a green crest that has the shape of all five. Until a pipe comes, its place is a dark hole with a brass ring below it.
 *
 * The origin is the middle of its front edge on the ground.
 */
import { Path, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, turned } from '../kit.ts';
import { shapeOf } from './gears.ts';
import { arc } from './ironwork.ts';
import { ORGAN } from './organ-measures.ts';

const { width, depth, height, pipes, pipe, gauge } = ORGAN;
type Point = [x: number, y: number];
const along = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);
const half = width / 2;

/** The right half of the crest's outline from the bottom to its point, `out` metres outside the pipes' tops. */
function gable(out: number): Point[] {
  const edge = half - 0.42 + out;
  return [[edge, 0.1 - out], ...curve([[edge, 7.9 - height + 0.5 + out], [1.5 + out * 0.8, 11.3 - height + out * 0.6], [0.66 + out * 0.6, 14.2 - height + out * 0.7], [0, 15.9 - height + out * 1.6]], 6)];
}

function outline(out: number): Point[] {
  const right = gable(out);
  return [...right, ...right.slice(0, -1).map(([x, y]): Point => [-x, y]).reverse()];
}

/** The empty case. */
export function organCase(): BufferGeometry {
  const middle = -depth / 2;
  const back = -depth + 0.45;
  const inner = new Path(outline(0).reverse().map(([x, y]) => new Vector2(x, y)));
  return join(
    ink(block(width + 0.5, 0.45, depth + 0.5, { bevel: 0.1 }).translate(0, 0, middle), 'bottle', { tone: -0.1 }),
    ink(block(width, height - 0.4, depth, { bevel: 0.1 }).translate(0, 0.4, middle), 'bottle', { tone: 0.05 }),
    ink(block(width + 0.4, 0.32, depth + 0.35, { bevel: 0.11 }).translate(0, height - 0.12, middle), 'bottle', { tone: 0.28 }),
    // The dark behind the pipes, and the crest around it.
    ink(plate(outline(0.1), 0.12, { bevel: 0.03 }).translate(0, height, back - 0.1), 'navy', { tone: -0.6 }),
    ink(plate(shapeOf(outline(0.34)), 0.5, { bevel: 0.08, holes: [inner] }).translate(0, height, back + 0.1), 'bottle', { tone: 0.22 }),
    ink(turned([[0.1, 0], [0.26, 0.14], [0.3, 0.36], [0.18, 0.6], [0.06, 0.8], [0, 1.15]], 14).translate(0, 16.35, back + 0.1), 'brass', { tone: 0.15 }),
    ...[-1, 1].map((side) => ink(turned([[0.1, 0], [0.24, 0.12], [0.28, 0.32], [0.16, 0.54], [0.05, 0.7], [0, 0.95]], 14).translate(side * (half - 0.08), height + 6, back + 0.1), 'brass', { tone: 0.15 })),
    ...[-1, 1].map((side) => ink(block(0.46, 6, 0.66, { bevel: 0.08 }).translate(side * (half - 0.08), height, back + 0.1), 'bottle', { tone: 0.12 })),
    ...pipes.flatMap(({ x }) => [
      ink(turned([[pipe.radius + 0.01, 0], [pipe.radius + 0.075, 0], [pipe.radius + 0.075, 0.13], [pipe.radius + 0.01, 0.17]], 20).translate(x, height + 0.19, pipe.z), 'brass'),
      ink(turned([[0, 0.02], [pipe.radius + 0.02, 0.03]], 18).translate(x, height + 0.19, pipe.z), 'navy', { tone: -0.8 }),
    ]),
    ...dial(),
    ...[-1.98, -0.72].flatMap(door),
  );
}

function dial(): BufferGeometry[] {
  const { x, y, radius, from, to } = gauge;
  const face = shapeOf(arc(0, 0, radius + 0.02, 0, 360, 40).slice(0, -1));
  return [
    ink(along(turned([[radius, 0], [radius + 0.17, 0.02], [radius + 0.17, 0.18], [radius + 0.06, 0.26], [radius, 0.2]], 44)), 'brass', { tone: 0.1 }),
    ink(plate(face, 0.12, { bevel: 0.02 }).translate(0, 0, 0.02), 'signal'),
    // The last fifth, where the steam gets short.
    ink(plate([...arc(0, 0, radius * 0.9, 90 - 76, 90 - 126, 8), ...arc(0, 0, radius * 0.64, 90 - 126, 90 - 76, 8)].reverse() as Point[], 0.04, { bevel: 0.01 }).translate(0, 0, 0.1), 'vermilion'),
    ...Array.from({ length: 9 }, (_, i) =>
      ink(block(0.07, i % 4 === 0 ? 0.28 : 0.17, 0.04, { bevel: 0.01 }).translate(0, radius * 0.6, 0.1).rotateZ(-(from + ((to - from) * i) / 8)), 'navy')),
  ].map((piece) => piece.translate(x, y, 0));
}

/** A small arched door with the fire behind its bars. */
function door(x: number): BufferGeometry[] {
  const arch = (radius: number, low: number): Point[] => [[-radius, low], [radius, low], ...arc(0, 0.95, radius, 0, 180, 10)] as Point[];
  return [
    ink(plate(arch(0.5, 0), 0.18, { bevel: 0.05 }).translate(0, 0, 0.05), 'bottle', { tone: 0.32 }),
    ink(plate(arch(0.34, 0.16), 0.06, { bevel: 0.02 }).translate(0, 0, 0.15), 'glow'),
    ...[-0.14, 0.14].map((at) => ink(block(0.065, 1.05, 0.06, { bevel: 0.015 }).translate(at, 0.16, 0.19), 'navy')),
  ].map((piece) => piece.translate(x, 0.85, 0));
}

export function organNeedle(): BufferGeometry {
  const { radius } = gauge;
  return join(
    ink(plate([[-0.05, -0.26], [0.05, -0.26], [0.07, 0], [0.02, radius * 0.78], [-0.02, radius * 0.78], [-0.07, 0]], 0.05, { bevel: 0.015 }), 'vermilion'),
    ink(along(turned([[0.14, 0], [0.14, 0.05], [0.08, 0.1], [0, 0.1]], 16)), 'brass'),
  );
}

/** One boiler. Its origin is the middle of its top edge, and it hangs down into its socket. */
export function organPipe(): BufferGeometry {
  const { radius: r, length } = pipe;
  // One clean stripe of moonlight down its left third. The rest is flat, far enough from every edge between two plates to
  // stay free of grain, which would otherwise cover something as narrow as this from top to bottom.
  const lit = (_at: unknown, facing: { x: number }) => (facing.x < -0.4 ? 0.5 : -0.25);
  const strap = (y: number) => ink(turned([[r, y - 0.07], [r + 0.04, y - 0.05], [r + 0.04, y + 0.05], [r, y + 0.07]], 20), 'navy', { tone: 0.2 });
  return join(
    ink(turned([[r, -length], [r, -0.12], [r + 0.02, -0.1]], 24), 'lilac', { tone: lit }),
    ink(turned([[r - 0.02, -0.12], [r + 0.07, -0.1], [r + 0.07, 0], [r - 0.06, 0.02], [r - 0.08, -0.3], [0, -0.3]], 24), 'brass'),
    ...[-3, -6, -9].map(strap),
    // The mouth: a brass lip over a dark slot.
    ink(plate([[-0.25, 0], [0.25, 0], [0.2, 0.5], [0, 0.95], [-0.2, 0.5]], 0.14, { bevel: 0.03 }).translate(0, -2.4, r - 0.03), 'brass'),
    ink(plate([[-0.24, -0.02], [0.24, -0.02], [0.24, -0.24], [-0.24, -0.24]].reverse() as Point[], 0.1, { bevel: 0.01 }).translate(0, -2.4, r - 0.02), 'navy', { tone: -0.8 }),
  );
}

/** Its lid. The origin is the hinge behind it. */
export function organLid(): BufferGeometry {
  const { radius: r } = pipe;
  return ink(turned([[r - 0.1, -0.04], [r + 0.04, 0], [r + 0.04, 0.07], [r * 0.74, 0.2], [r * 0.3, 0.28], [0.08, 0.3], [0.07, 0.38], [0.13, 0.46], [0.07, 0.55], [0, 0.57]], 22).translate(0, 0, r), 'brass', { tone: 0.15 });
}
