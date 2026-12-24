/**
 * Stand-in for the station, Nearly, in its six parts. It takes one section of land, 4 m by 6 m.
 * Every part above the platform is rigid and at most 3 m long, with feet that reach into the
 * land, so that it can go round the smallest wheel without showing a gap under it.
 */
import type { BufferGeometry } from 'three';
import { Shape, SphereGeometry } from 'three';
import { block, crease, ink, join, plate, rod, turned } from '../src/models/kit.ts';
import type { InkName } from '../src/techart/style/inks.ts';

/** How far feet reach below the land. */
const FOOT = 0.26;
export const STATION_PARTS = ['platform', 'name', 'house', 'roof', 'awning', 'clock'] as const;
export type StationPart = (typeof STATION_PARTS)[number];

/** Straight strokes in a box one unit high: each a pair of points. */
const LETTERS: Record<string, [number, number, number, number][]> = {
  N: [[0, 0, 0, 1], [0, 1, 0.66, 0], [0.66, 0, 0.66, 1]],
  E: [[0, 0, 0, 1], [0, 0, 0.5, 0], [0, 0.5, 0.44, 0.5], [0, 1, 0.5, 1]],
  A: [[0, 0, 0.38, 1], [0.38, 1, 0.76, 0], [0.15, 0.34, 0.61, 0.34]],
  R: [[0, 0, 0, 1], [0, 1, 0.34, 1], [0.34, 1, 0.5, 0.87], [0.5, 0.87, 0.5, 0.65], [0.5, 0.65, 0.34, 0.5], [0.34, 0.5, 0, 0.5], [0.26, 0.5, 0.56, 0]],
  L: [[0, 0, 0, 1], [0, 0, 0.48, 0]],
  Y: [[0, 1, 0.34, 0.48], [0.68, 1, 0.34, 0.48], [0.34, 0.48, 0.34, 0]],
};
function lettering(text: string, height: number, name: InkName): BufferGeometry[] {
  const width = (c: string) => Math.max(...LETTERS[c]!.flatMap(([a, , b]) => [a, b]));
  const gap = 0.3;
  const total = [...text].reduce((sum, c) => sum + width(c) + gap, -gap);
  let x = -total / 2;
  return [...text].flatMap((c) => {
    const strokes = LETTERS[c]!.map(([ax, ay, bx, by]) => {
      const l = Math.hypot(bx - ax, by - ay) * height, a = Math.atan2(by - ay, bx - ax);
      const t = height * 0.15;
      return ink(block(l + t, t, 0.02, { bevel: 0 }).translate(0, -t / 2, 0).rotateZ(a).translate((x + (ax + bx) / 2) * height, ((ay + by) / 2) * height, 0), name);
    });
    x += width(c) + gap;
    return strokes;
  });
}

const post = (x: number, z: number, top: number): BufferGeometry => ink(turned([[0.13, -FOOT], [0.13, 0.22], [0.075, 0.3], [0.06, top - 0.24], [0.12, top - 0.1], [0.15, top]], 14).translate(x, 0, z), 'bottle');

const build: Record<StationPart, () => BufferGeometry> = {
  /** Bends with the wheels like the ground does. Drawn here as it lies flat. */
  platform: () => join(
    ink(block(3.96, 0.2, 5.0, { bevel: 0.05 }).translate(0, -0.06, 0.4), 'paper'),
    ink(block(3.98, 0.05, 0.3, { bevel: 0.015 }).translate(0, 0.12, 2.62), 'brass'),
  ),
  /** A board and nothing else on an empty platform. That is the joke, for several laps. */
  name: () => join(
    ...[-1.02, 1.02].map((x) => ink(turned([[0.075, -FOOT], [0.06, 1.36], [0.11, 1.4], [0.11, 1.46], [0.06, 1.5], [0, 1.62]], 14).translate(x, 0, 0), 'bottle')),
    ink(block(2.0, 0.62, 0.08, { bevel: 0.025 }).translate(0, 0.68, 0), 'bottle'),
    ink(block(1.86, 0.48, 0.1, { bevel: 0.02 }).translate(0, 0.75, 0.01), 'paper'),
    ...lettering('NEARLY', 0.26, 'bottle').map((g) => g.translate(0, 0.86, 0.068)),
  ).translate(0, 0.12, 2.42),
  house: () => join(
    ink(block(2.7, 1.5 + FOOT, 1.7, { bevel: 0.03, taper: 0.98 }).translate(0, -FOOT, -1.25), 'paper'),
    ink(block(2.76, 0.34 + FOOT, 1.76, { bevel: 0.03 }).translate(0, -FOOT, -1.25), 'bottle'),
    ink(plate(arch(0.56, 1.16), 0.06, { bevel: 0.015 }).translate(0, 0.12, -0.38), 'bottle'),
    ...[-0.88, 0.88].flatMap((x) => [
      ink(plate(arch(0.54, 0.74), 0.05, { bevel: 0.012 }).translate(x, 0.5, -0.39), 'timber'),
      ink(plate(arch(0.44, 0.64), 0.06, { bevel: 0 }).translate(x, 0.55, -0.375), 'pane'),
      ink(block(0.04, 0.6, 0.02, { bevel: 0 }).translate(x, 0.56, -0.338), 'timber'),
    ]),
  ),
  /** The red that says somebody lives here, on the largest roof on the strip. */
  roof: () => {
    const half = 1.12, h = 1.0;
    const s = new Shape();
    s.moveTo(-half, -0.1); s.quadraticCurveTo(-half * 0.42, h * 0.34, 0, h); s.quadraticCurveTo(half * 0.42, h * 0.34, half, -0.1);
    s.lineTo(half - 0.06, -0.17); s.lineTo(-half + 0.06, -0.17); s.closePath();
    return join(
      ink(plate(s, 3.0, { bevel: 0.03, steps: 6 }).rotateY(Math.PI / 2), 'vermilion', { tone: (p) => (p.y - 0.4) * 0.35 }),
      ...[-0.95, 0.95].map((x) => ink(block(0.24, 0.66, 0.24, { bevel: 0.02, taper: 0.88 }).translate(x, 0.42, -0.34), 'timber')),
      ...[-0.95, 0.95].map((x) => ink(block(0.3, 0.07, 0.3, { bevel: 0.015 }).translate(x, 1.06, -0.34), 'paper')),
    ).translate(0, 1.5, -1.25);
  },
  /** The big shape. It reaches out over the platform, towards the train. */
  awning: () => {
    const w = 3.0, from = -0.42, to = 1.8, high = 2.02, low = 1.78;
    const scallops = 10, pitch = w / scallops;
    const edge = new Shape(); edge.moveTo(-w / 2, 0.16); edge.lineTo(-w / 2, 0);
    for (let i = 0; i < scallops; i++) { const x = -w / 2 + (i + 0.5) * pitch; edge.absarc(x, 0, pitch / 2, Math.PI, 0, false); }
    edge.lineTo(w / 2, 0.16); edge.closePath();
    const boards: BufferGeometry[] = [];
    for (let i = 0; i < scallops; i++) boards.push(ink(plate([[from, high], [to, low], [to, low + 0.07], [from, high + 0.07]], pitch, { bevel: 0.006 }).rotateY(-Math.PI / 2).translate(-w / 2 + (i + 0.5) * pitch, 0, 0), i % 2 ? 'paper' : 'wheat'));
    return join(
      ...boards,
      ink(plate(edge, 0.05, { bevel: 0.01, steps: 5 }).translate(0, low - 0.09, to), 'paper'),
      post(-1.28, 1.55, low), post(1.28, 1.55, low),
      ...[-1.28, 1.28].flatMap((x) => [
        ink(rod([[x, 1.2, 1.55], [x - Math.sign(x) * 0.18, 1.52, 1.55], [x - Math.sign(x) * 0.42, 1.46, 1.55]], 0.022, { sides: 6, bend: true }), 'bottle'),
        ink(crease(new SphereGeometry(0.1, 14, 10), Math.PI).translate(x - Math.sign(x) * 0.42, 1.37, 1.55), 'glow')]),
    );
  },
  /** The last part gives the time. A blank face without hands would do the same job sooner, so it comes whole. */
  clock: () => join(
    ink(block(1.06, 1.12, 0.8, { bevel: 0.03 }).translate(0, 1.95, -0.86), 'paper'),
    ink(turned([[0.92, 0], [0.86, 0.05], [0.4, 0.2], [0.12, 0.36], [0, 0.4]], 4).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(0, 3.03, -0.86), 'vermilion', { tone: 0.2 }),
    ink(turned([[0, -0.06], [0.47, -0.06], [0.5, 0], [0.5, 0.06], [0.42, 0.09], [0.41, 0.04], [0, 0.04]], 32).rotateX(Math.PI / 2).translate(0, 2.52, -0.44), 'bottle'),
    ink(turned([[0, 0], [0.41, 0], [0.41, 0.02], [0, 0.02]], 32).rotateX(Math.PI / 2).translate(0, 2.52, -0.39), 'signal'),
    ink(block(0.05, 0.36, 0.02, { bevel: 0 }).translate(0, -0.05, 0).rotateZ(0.62).translate(0, 2.52, -0.355), 'plum'),
    ink(block(0.07, 0.25, 0.02, { bevel: 0 }).translate(0, -0.04, 0).rotateZ(0.06).translate(0, 2.52, -0.35), 'plum'),
  ),
};
function arch(w: number, h: number): Shape {
  const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.closePath(); return s;
}

/** The station with this many of its parts, from 1 to 6. */
export const station = (parts: number): BufferGeometry => join(...STATION_PARTS.slice(0, parts).map((id) => build[id]()));
