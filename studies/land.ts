/** Scenery for the studies: hills, trees, houses, mountains. */
import { BufferAttribute, BufferGeometry, Shape, SphereGeometry, Vector3 } from 'three';
import { block, crease, curve, ink, join, plate, turned } from '../src/models/kit.ts';
import type { InkName } from '../src/techart/style/inks.ts';

export const HALF = 3;

/** A surface over a grid. Normals come from the function, so curves are smooth. */
export function sheet(nx: number, nz: number, at: (u: number, v: number) => [number, number, number], hint?: [number, number, number]): BufferGeometry {
  const p: number[] = [], n: number[] = [], index: number[] = [];
  const e = 1e-3;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / nz;
    p.push(...at(u, v));
    if (hint) { n.push(...hint); continue; }
    const du = new Vector3(...at(u + e, v)).sub(new Vector3(...at(u - e, v)));
    const dv = new Vector3(...at(u, v + e)).sub(new Vector3(...at(u, v - e)));
    const m = dv.cross(du).normalize();
    n.push(m.x, m.y, m.z);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  g.setIndex(index);
  return g;
}

export interface HillShape { rx: number; z: number; rz: number; h: number; skew: number }
const edge = (z: number) => { const t = Math.max(0, Math.min(1, (HALF - z) / 1.5)); return 0.2 + 0.8 * t * t * (3 - 2 * t); };
export const hillHeight = (s: HillShape, x: number, z: number): number => {
  const v = (z - s.z) / s.rz;
  let u = x / s.rx;
  for (let i = 0; i < 2; i++) { const h = Math.max(0, 1 - u * u - v * v); u = (x - s.skew * h) / s.rx; }
  const q = 1 - u * u - v * v;
  return q > 0 ? s.h * Math.pow(q, 1.12) * edge(z) : -0.15;
};
export function hill(s: HillShape, a: InkName, b: InkName = a, soil: InkName = 'plum', split = 0): BufferGeometry {
  const z0 = Math.max(-HALF, s.z - s.rz), z1 = Math.min(HALF, s.z + s.rz);
  const reach = s.rx + Math.abs(s.skew);
  const top = sheet(22, 12, (u, v) => {
    const x = (u * 2 - 1) * reach, z = z0 + (z1 - z0) * v;
    return [x, hillHeight(s, x, z), z];
  });
  ink(top, a, {
    tone: (p) => -0.62 * Math.pow(1 - Math.max(0, p.y) / s.h, 1.7),
    to: b,
    blend: (p) => (split === 0 ? 0 : Math.max(0, Math.min(1, (p.x * 0.8 + Math.sin(p.z * 1.3) * 0.5 - split * s.rx * 0.2) * 3 + 0.5))),
  });
  const pieces = [top];
  if (s.z + s.rz > HALF) {
    const wall = sheet(22, 1, (u, v) => {
      const x = (u * 2 - 1) * reach;
      return [x, v > 0.5 ? -0.1 : Math.max(-0.1, hillHeight(s, x, HALF)), HALF];
    }, [0, 0, 1]);
    pieces.push(ink(wall, soil));
  }
  return join(...pieces);
}

/** One cell of the belt, cut along a curve so that fields meet in a line. */
const cut = (z: number) => Math.sin(z * 0.8 + 0.6) * 0.6 + z * 0.12;
export function ground(len: number, a: InkName, soil: InkName = 'plum', furrows = false): BufferGeometry {
  const top = sheet(furrows ? 16 : 6, 10, (u, v) => { const z = -HALF + v * HALF * 2; return [u * len + cut(z), 0, z]; });
  ink(top, a, { tone: furrows ? (p) => (Math.round(((p.x - cut(p.z)) / len) * 16) % 2 ? -0.42 : 0.1) : 0 });
  const wall = sheet(6, 1, (u, v) => [u * len + cut(HALF), -v * 0.16, HALF], [0, 0, 1]);
  const back = sheet(6, 1, (u, v) => [(1 - u) * len + cut(-HALF), -v * 0.16, -HALF], [0, 0, -1]);
  const pieces = [top, ink(wall, soil), ink(back, soil)];
  const slats = 6;
  for (let i = 0; i < slats; i++) pieces.push(ink(block(len / slats - 0.08, 0.14, HALF * 2 + 0.3, { bevel: 0.03 }).translate((i + 0.5) * (len / slats), -0.3, 0), 'timber'));
  return join(...pieces);
}

export function pine(sides = 10): BufferGeometry {
  const tier = (y: number, r: number, h: number) =>
    ink(turned([[r * 0.35, y + h * 0.12], [r * 0.99, y], ...curve([[r, y + 0.02], [r * 0.5, y + h * 0.36], [r * 0.2, y + h * 0.75], [0, y + h]], 2)], sides), 'pine', {
      tone: (p) => 0.18 - 0.75 * Math.max(0, (p.y - y) / h - 0.42),
    });
  return join(ink(turned([[0.075, -0.1], [0.055, 0.4]], 6), 'plum'), tier(0.26, 0.48, 0.74), tier(0.68, 0.38, 0.66), tier(1.06, 0.27, 0.68));
}
export const poplar = () => join(
  ink(turned([[0.05, -0.1], [0.04, 0.4]], 6), 'plum'),
  ink(turned(curve([[0, 0.24], [0.17, 0.36], [0.235, 0.7], [0.19, 1.15], [0.08, 1.6], [0, 1.85]], 2), 12), 'lime', { tone: (p) => (p.y - 1.1) * 0.35 }),
);
export function roundTree(name: InkName): BufferGeometry {
  const ball = (x: number, y: number, z: number, r: number) =>
    ink(crease(new SphereGeometry(r, 14, 9).scale(1, 0.88, 1).translate(x, y, z), Math.PI), name, { tone: (p) => (p.y - y) * 0.7 });
  return join(ink(turned([[0.075, -0.1], [0.05, 0.6]], 6), 'plum'), ball(0, 0.86, 0, 0.44), ball(0.32, 0.68, 0.1, 0.27), ball(-0.28, 0.62, -0.06, 0.24));
}

/** Roof with a sagging ridge line, like a book left open face down. */
function roof(w: number, d: number, h: number, over: number, name: InkName): BufferGeometry {
  const s = new Shape();
  s.moveTo(-d / 2 - over, -0.08); s.quadraticCurveTo(-d * 0.2, h * 0.36, 0, h);
  s.quadraticCurveTo(d * 0.2, h * 0.36, d / 2 + over, -0.08); s.lineTo(d / 2 + over - 0.05, -0.15);
  s.quadraticCurveTo(d * 0.16, h * 0.22, 0, h * 0.8); s.quadraticCurveTo(-d * 0.16, h * 0.22, -d / 2 - over + 0.05, -0.15); s.closePath();
  return ink(plate(s, w + over * 2, { bevel: 0.02, steps: 5 }).rotateY(Math.PI / 2), name, { tone: (p) => (p.y - h * 0.4) * 0.35 });
}
const gable = (d: number, h: number, w: number) => plate([[-d / 2 + 0.03, -0.05], [d / 2 - 0.03, -0.05], [d * 0.19, h * 0.3], [0, h * 0.86], [-d * 0.19, h * 0.3]], w, { bevel: 0.008 }).rotateY(Math.PI / 2);
export function cottage(roofInk: InkName = 'vermilion'): BufferGeometry {
  const w = 1.15, d = 0.8, h = 0.52;
  const pane = (x: number, y: number, z: number, turn = 0) => ink(block(0.18, 0.21, 0.03, { bevel: 0.008 }).rotateY(turn).translate(x, y, z), 'pane');
  return join(
    ink(block(w, h + 0.1, d, { bevel: 0.02, taper: 0.96 }).translate(0, -0.1, 0), 'paper'),
    ink(gable(d, 0.82, w * 0.93).translate(0, h, 0), 'paper'),
    roof(w * 0.96, d * 0.98, 0.82, 0.1, roofInk).translate(0, h, 0),
    ink(block(0.17, 0.62, 0.17, { bevel: 0.02, taper: 0.86 }).translate(0.32, h + 0.36, 0.08), 'timber'),
    ink(block(0.22, 0.06, 0.22, { bevel: 0.015 }).translate(0.32, h + 0.96, 0.08), 'paper'),
    pane(-0.33, 0.2, d / 2), pane(0.33, 0.2, d / 2), pane(-0.33, 0.2, -d / 2), pane(0.33, 0.2, -d / 2),
    pane(w / 2, 0.22, 0, Math.PI / 2), pane(-w / 2, 0.22, 0, Math.PI / 2), pane(w / 2 - 0.03, 0.66, 0, Math.PI / 2), pane(-w / 2 + 0.03, 0.66, 0, Math.PI / 2),
    ink(block(0.19, 0.34, 0.04, { bevel: 0.01 }).translate(0, -0.02, d / 2), 'bottle'),
  );
}
export function church(): BufferGeometry {
  return join(
    ink(block(0.6, 1.55, 0.6, { bevel: 0.03, taper: 0.9 }).translate(-0.55, -0.1, 0), 'paper'),
    ink(turned([[0.47, 0], [0.41, 0.05], ...curve([[0.3, 0.26], [0.13, 0.8], [0, 1.5]], 2)], 4).rotateY(Math.PI / 4).translate(-0.55, 1.45, 0), 'bottle'),
    ink(block(1.1, 0.75, 0.72, { bevel: 0.02 }).translate(0.2, -0.1, 0), 'paper'),
    ink(gable(0.72, 0.72, 0.98).translate(0.22, 0.65, 0), 'paper'),
    roof(1.05, 0.72, 0.72, 0.07, 'bottle').translate(0.22, 0.65, 0),
    ...[0.0, 0.32, 0.62].map((x) => ink(block(0.11, 0.34, 0.03, { bevel: 0.01 }).translate(x, 0.16, 0.36), 'pane')),
    ink(block(0.13, 0.3, 0.03, { bevel: 0.01 }).translate(-0.55, 0.95, 0.275), 'pane'),
  );
}

/** Two planes that meet in one crisp ridge. The snow line is cut into the mesh as a zigzag. */
export function mountain(w: number, h: number, seed: number): BufferGeometry {
  const rnd = (i: number) => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5; return x - Math.floor(x); };
  const lean = (rnd(1) - 0.5) * 0.24 * w;
  const at = (side: number, f: number, t: number): [number, number, number] => {
    const ridge = lean * t + Math.sin(t * 5 + seed) * 0.05 * w * t * (1 - t) * 2;
    const wide = (w / 2) * Math.pow(1 - t, 1.18);
    return [ridge + side * wide * f, h * t, (1 - t) * 1.7 * (1 - f)];
  };
  const pieces: BufferGeometry[] = [];
  const teeth = 6;
  for (const side of [-1, 1]) {
    const line = Array.from({ length: teeth + 1 }, (_, k) => 0.6 + (k % 2 ? -0.15 : 0.06) * (0.6 + rnd(k + side * 9) * 0.7));
    const snow = (f: number) => { const k = Math.min(teeth - 1, Math.floor(f * teeth)); const r = f * teeth - k; return line[k]! * (1 - r) + line[k + 1]! * r; };
    const piece = (from: (f: number) => number, to: (f: number) => number, name: InkName) => {
      const g = sheet(teeth, 4, (u, v) => { const f = side > 0 ? u : 1 - u; const c = Math.max(0, Math.min(1, f)); return at(side, f, from(c) + (to(c) - from(c)) * (1 - v)); });
      // One plane, one tone. Only the foot is sprayed.
      const n = new Vector3(side * 0.62, 0.34, 0.7).normalize();
      const normal = g.getAttribute('normal');
      for (let i = 0; i < normal.count; i++) normal.setXYZ(i, n.x, n.y, n.z);
      pieces.push(ink(g, name, { tone: name === 'paper' ? 0 : (p) => -0.5 * Math.pow(1 - p.y / h, 2) }));
    };
    piece(() => -0.03, snow, 'lilac');
    piece(snow, () => 1, 'paper');
  }
  return join(...pieces);
}
