/** Wheel, train, people and shed for the studies. */
import { BufferGeometry, CylinderGeometry, Path, Shape, SphereGeometry, Vector3 } from 'three';
import { around, block, crease, curve, ink, join, plate, rod, turned } from '../src/models/kit.ts';
import type { InkName, LiveryName } from '../src/techart/style/inks.ts';
import { sheet } from './land.ts';

function ring(outer: number, inner: number, depth: number, steps = 40, bevel = 0.05): BufferGeometry {
  const s = new Shape().absarc(0, 0, outer, 0, Math.PI * 2, false);
  return plate(s, depth, { holes: [new Path().absarc(0, 0, inner, 0, Math.PI * 2, true)], steps, bevel });
}

/** A wheel that carries the strip by its edges. Land passes between the two rims. Turns about z. */
export function wheel(r: number, half: number, spokes = 10, inside = false): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  const sides = Math.round(r * 6 + 14);
  const teeth = Math.round(r * 7);
  // A rim outside the land when the land faces the hub, inside it otherwise.
  const [outer, inner] = inside ? [r + 0.55, r + 0.12] : [r, r - 0.4];
  for (const s of [-1, 1]) {
    const z = s * half;
    pieces.push(ink(ring(outer, inner, 0.3, sides, 0.06).translate(0, 0, z), 'brass'));
    if (!inside) pieces.push(ink(ring(inner + 0.02, inner - 0.16, 0.18, sides, 0.03).translate(0, 0, z), 'vermilion'));
    for (const tooth of around(teeth, () => block(0.26, 0.2, 0.26, { bevel: 0.04, taper: [0.6, 1] }).translate(0, outer - 0.03, z), 'z')) pieces.push(ink(tooth, 'brass'));
    const hub = Math.max(0.5, r * 0.11);
    if (spokes > 0) for (const spoke of around(spokes, () => plate([[-hub * 0.42, hub * 0.6], [hub * 0.42, hub * 0.6], [r * 0.021 + 0.02, inner - 0.1], [-r * 0.021 - 0.02, inner - 0.1]], 0.16, { bevel: 0.05 }).translate(0, 0, z), 'z'))
      pieces.push(ink(spoke, 'vermilion', { tone: (p) => 0.22 - Math.max(0, 1 - Math.hypot(p.x, p.y) / (r * 0.5)) * 0.75 }));
    if (spokes > 0) pieces.push(ink(turned([[0, -0.2], [hub * 1.25, -0.2], [hub * 1.25, 0.06], [hub * 0.95, 0.16], [hub * 0.9, 0.3], [hub * 0.45, 0.42], [0, 0.42]], 28).rotateX((s * Math.PI) / 2).translate(0, 0, z), 'brass'));
  }
  return join(...pieces);
}

/** Tapered lattice stand for a wheel, feet on y = 0. */
export function stand(h: number, spread: number): BufferGeometry {
  const leg = (s: number) => ink(plate([[s * spread - 0.28, 0], [s * spread + 0.28, 0], [s * 0.16 + 0.2, h], [s * 0.16 - 0.2, h]], 0.42, { bevel: 0.06 }), 'bottle', { tone: (p) => -0.5 + p.y / h * 0.8 });
  const tie = (y: number) => { const half = spread * (1 - y / h) + 0.16; return ink(block(half * 2, 0.24, 0.26, { bevel: 0.05 }).translate(0, y, 0), 'bottle'); };
  return join(leg(-1), leg(1), tie(h * 0.3), tie(h * 0.62),
    ink(block(spread * 2 + 1.2, 0.3, 0.9, { bevel: 0.07, taper: [0.94, 0.8] }), 'bottle'),
    ink(turned([[0, -0.3], [0.42, -0.3], [0.42, 0.3], [0, 0.3]], 18).rotateX(Math.PI / 2).translate(0, h, 0), 'bottle'));
}

const roundedWindow = (w: number, h: number, r: number, x: number, y: number) => {
  const p = new Path(); const [l, b, rr, t] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  p.moveTo(l + r * 0.4, b); p.lineTo(l, b + r * 0.4); p.lineTo(l, t - r); p.absarc(l + r, t - r, r, Math.PI, Math.PI / 2, true);
  p.lineTo(rr - r, t); p.absarc(rr - r, t - r, r, Math.PI / 2, 0, true); p.lineTo(rr, b + r * 0.4); p.lineTo(rr - r * 0.4, b); p.closePath(); return p;
};
export const CAR = { length: 13.4, width: 2.9, wall: 2.55, window: { w: 2.02, h: 1.2, y: 1.66, pitch: 2.42, count: 5 } };
const windowXs = () => Array.from({ length: CAR.window.count }, (_, i) => (i - (CAR.window.count - 1) / 2) * CAR.window.pitch);

function roofLine(half: number, rise: number, from: number, inset = 0): [number, number][] {
  return curve([[-half + inset, from], [-half * 0.86 + inset, rise * 0.52], [-half * 0.5, rise * 0.88], [0, rise], [half * 0.5, rise * 0.88], [half * 0.86 - inset, rise * 0.52], [half - inset, from]], 4);
}

export function carriage(): BufferGeometry {
  const { length: L, width: W, wall: H, window: win } = CAR;
  const xs = windowXs();
  const side = (z: number) => {
    const out: BufferGeometry[] = [];
    const outline: [number, number][] = [[-L / 2, 0], [L / 2, 0], [L / 2, H], [-L / 2, H]];
    const s = Math.sign(z);
    out.push(ink(plate(outline, 0.09, { bevel: 0.015, steps: 6, holes: xs.map((x) => roundedWindow(win.w, win.h, 0.3, x, win.y)) }).translate(0, 0, z), 'vermilion', { tone: (p) => (p.y < 0.9 ? (p.y - 0.9) * 0.3 : 0) }));
    out.push(ink(plate(outline, 0.05, { bevel: 0.0, steps: 6, holes: xs.map((x) => roundedWindow(win.w - 0.04, win.h - 0.04, 0.29, x, win.y)) }).translate(0, 0, z - s * 0.08), 'plum'));
    for (const x of xs) {
      const frame = new Shape(roundedWindow(win.w + 0.18, win.h + 0.18, 0.37, x, win.y).getPoints(6));
      out.push(ink(plate(frame, 0.05, { bevel: 0.015, steps: 6, holes: [roundedWindow(win.w - 0.02, win.h - 0.02, 0.29, x, win.y)] }).translate(0, 0, z + s * 0.06), 'brass'));
      const inner = new Shape(roundedWindow(win.w + 0.14, win.h + 0.14, 0.35, x, win.y).getPoints(6));
      out.push(ink(plate(inner, 0.06, { bevel: 0.018, steps: 6, holes: [roundedWindow(win.w - 0.06, win.h - 0.06, 0.28, x, win.y)] }).translate(0, 0, z - s * 0.13), 'timber'));
    }
    out.push(ink(block(L + 0.06, 0.1, 0.06, { bevel: 0.02 }).translate(0, 0.8, z + s * 0.06), 'paper'));
    out.push(ink(block(L + 0.06, 0.05, 0.05, { bevel: 0.01 }).translate(0, 0.66, z + s * 0.06), 'brass'));
    out.push(ink(block(L + 0.06, 0.08, 0.06, { bevel: 0.02 }).translate(0, H - 0.1, z + s * 0.06), 'brass'));
    return out;
  };
  const wheels: BufferGeometry[] = [];
  for (const bogie of [-L / 2 + 2, L / 2 - 2]) {
    wheels.push(ink(block(2.6, 0.34, W * 0.72, { bevel: 0.06 }).translate(bogie, -0.42, 0), 'bottle'));
    for (const dx of [-0.8, 0.8]) for (const s of [-1, 1]) wheels.push(
      ink(turned([[0, -0.08], [0.46, -0.08], [0.46, 0.06], [0.36, 0.1], [0.34, 0.05], [0.16, 0.05], [0.12, 0.14], [0, 0.14]], 26).rotateX((s * Math.PI) / 2).translate(bogie + dx, -0.62, s * (W / 2 - 0.42)), 'brass'),
      ink(turned([[0.13, 0], [0.33, 0], [0.33, 0.07], [0.13, 0.07]], 26).rotateX((s * Math.PI) / 2).translate(bogie + dx, -0.62, s * (W / 2 - 0.42)), 'vermilion'));
  }
  const end = (x: number) => ink(plate([[-W / 2, 0], [W / 2, 0], [W / 2, H], ...roofLine(W / 2, 0.68, 0).reverse().map(([a, c]) => [a, c + H] as [number, number]), [-W / 2, H]], 0.12, { bevel: 0.03 }).rotateY(Math.PI / 2).translate(x, 0, 0), 'vermilion');
  const outer = roofLine(W / 2 + 0.18, 0.76, 0), under = roofLine(W / 2 - 0.02, 0.62, 0);
  const roof = plate([...outer, ...[...under].reverse()], L + 0.5, { bevel: 0.03 }).rotateY(Math.PI / 2).translate(0, H, 0);
  const lining = (inset: number, depth: number) => plate([...roofLine(W / 2 - 0.06, 0.6 - inset, 0), ...roofLine(W / 2 - 0.12, 0.6 - inset - depth, 0).reverse()], 0.14, { bevel: 0.02 }).rotateY(Math.PI / 2);
  const inside: BufferGeometry[] = [
    // Ceiling cloth and its ribs.
    ink(plate([...roofLine(W / 2 - 0.03, 0.61, 0), ...roofLine(W / 2 - 0.05, 0.585, 0).reverse()], L - 0.1, { bevel: 0 }).rotateY(Math.PI / 2).translate(0, H, 0), 'bottle'),
    ...Array.from({ length: win.count + 1 }, (_, i) => ink(lining(0.02, 0.1).translate((i - win.count / 2) * win.pitch, H, 0), 'navy')),
    // The bench everyone shares. All of them face the view.
    ink(block(L - 1.2, 0.16, 0.62, { bevel: 0.05 }).translate(0, 0.42, -0.5), 'vermilion'),
    ink(block(L - 1.2, 0.42, 0.5, { bevel: 0.04 }).translate(0, 0, -0.5), 'plum'),
    ink(block(L - 1.2, 0.5, 0.14, { bevel: 0.06, lean: [0, 0.1] }).translate(0, 0.52, -0.16), 'vermilion', { tone: (p) => (p.y - 0.9) * 0.6 }),
    ink(block(L - 1.1, 0.07, 0.17, { bevel: 0.03 }).translate(0, 1.0, -0.06), 'brass'),
  ];
  const far = -W / 2 + 0.12;
  for (const x of xs) {
    // Curtains tied back at both sides of each window.
    for (const s of [-1, 1]) {
      const half = win.w / 2 + 0.14;
      const top = win.y + win.h / 2 + 0.12, low = win.y - win.h / 2 - 0.1;
      const drape = [[half + 0.02, top], [half - 0.3, top], ...curve([[half - 0.3, top - 0.05], [half - 0.26, win.y + 0.24], [half - 0.08, win.y - 0.14], [half - 0.07, win.y - 0.22], [half - 0.15, low]], 5), [half + 0.02, low]] as [number, number][];
      inside.push(ink(plate(drape.map(([a, c]) => [s * a + x, c] as [number, number]), 0.09, { bevel: 0.03 }).translate(0, 0, far + 0.1), 'vermilion', { tone: (p) => Math.sin(Math.abs(p.x - x) * 60) * 0.5 }));
      inside.push(ink(block(0.13, 0.06, 0.13, { bevel: 0.02 }).translate(x + s * (half - 0.04), win.y - 0.21, far + 0.1), 'brass'));
    }
    inside.push(ink(block(win.w + 0.5, 0.05, 0.05, { bevel: 0.015 }).translate(x, win.y + win.h / 2 + 0.13, far + 0.12), 'brass'));
  }
  // Rack with luggage, a ledge, and a globe lamp between the windows.
  for (let i = 0; i < 5; i++) inside.push(ink(block(L - 0.3, 0.026, 0.03, { bevel: 0.008 }).translate(0, H - 0.06, far + 0.1 + i * 0.12), i === 4 ? 'brass' : 'plum'));
  for (let i = 0; i <= win.count; i++) inside.push(ink(plate(curve([[0, 0], [0.56, 0.0], [0.54, -0.05], [0.14, -0.1], [0, -0.3]], 3), 0.045, { bevel: 0.012 }).rotateY(-Math.PI / 2).translate((i - win.count / 2) * win.pitch, H - 0.06, far + 0.02), 'brass'));
  const cases: [number, number, number, InkName][] = [[-5.4, 0.72, 0.26, 'timber'], [-4.5, 0.5, 0.2, 'vermilion'], [-3.2, 0.62, 0.3, 'wheat'], [-1.55, 0.8, 0.26, 'rust'], [-0.5, 0.5, 0.2, 'wheat'], [0.95, 0.66, 0.3, 'timber'], [1.85, 0.44, 0.22, 'lilac'], [3.3, 0.78, 0.26, 'vermilion'], [4.6, 0.6, 0.28, 'timber'], [5.5, 0.44, 0.2, 'lilac']];
  for (const [x, w, h, name] of cases) inside.push(
    ink(block(w, h * 0.92, 0.3, { bevel: 0.035 }).translate(x, H - 0.03, far + 0.44), name),
    ...[-0.27, 0.27].map((f) => ink(block(0.045, h * 0.92 + 0.012, 0.32, { bevel: 0.01 }).translate(x + w * f, H - 0.032, far + 0.44), 'plum')));
  inside.push(ink(block(L - 0.2, 0.05, 0.26, { bevel: 0.02 }).translate(0, win.y - win.h / 2 - 0.13, far + 0.14), 'timber'));
  for (let i = 1; i < win.count; i++) inside.push(
    ink(crease(new SphereGeometry(0.1, 18, 12), Math.PI).translate((i - win.count / 2) * win.pitch, win.y + 0.34, far + 0.2), 'glow'),
    ink(turned([[0.05, -0.17], [0.075, -0.12], [0.06, -0.08]], 14).translate((i - win.count / 2) * win.pitch, win.y + 0.34, far + 0.2), 'brass'),
    ink(block(0.04, 0.04, 0.2, { bevel: 0.01 }).translate((i - win.count / 2) * win.pitch, win.y + 0.17, far + 0.1), 'brass'));
  return join(
    ...side(W / 2), ...side(-W / 2), end(-L / 2), end(L / 2),
    ink(roof, 'paper'),
    ...Array.from({ length: 5 }, (_, i) => ink(turned([[0.2, 0], [0.16, 0.14], [0.25, 0.17], [0.22, 0.27], [0, 0.3]], 18).translate((i - 2) * 2.5, H + 0.72, 0), 'brass')),
    ink(block(L, 0.16, W - 0.1, { bevel: 0.02 }).translate(0, -0.08, 0), 'plum'),
    ink(block(L + 0.1, 0.3, W * 0.86, { bevel: 0.05 }).translate(0, -0.3, 0), 'bottle'),
    ...inside, ...wheels,
  );
}

/** Stand-in for the locomotive: one long shape that leans into a journey it is not making. */
export function locomotive(): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  const barrel = turned([[0, 0], ...curve([[0.35, 0.03], [0.86, 0.32], [1.16, 1.0], [1.26, 2.0]], 5), [1.26, 6.2], [1.32, 6.25], [1.32, 6.5], [0, 6.5]], 36).rotateZ(-Math.PI / 2);
  pieces.push(ink(barrel.translate(-5.2, 1.75, 0), 'vermilion', { tone: (p) => (p.y - 1.75) * 0.22 }));
  for (const x of [-3.0, -1.2, 0.6]) pieces.push(ink(turned([[1.29, -0.06], [1.32, 0], [1.29, 0.06]], 36).rotateZ(-Math.PI / 2).translate(x, 1.75, 0), 'brass'));
  const cab: [number, number][] = [[0, 0], [2.3, 0], [2.3, 3.1], ...curve([[2.4, 3.2], [1.2, 3.42], [-0.1, 3.2]], 3), [-0.35, 2.6]];
  pieces.push(ink(plate(cab, 2.8, { bevel: 0.06, holes: [] }).translate(1.1, 0.25, 0), 'vermilion'));
  for (const s of [-1, 1]) pieces.push(ink(plate(new Shape(roundedWindow(1.0, 0.8, 0.22, 2.3, 2.45).getPoints(6)), 0.06, { bevel: 0.01 }).translate(0, 0, s * 1.42), 'plum'));
  pieces.push(ink(turned([[0.34, 0], [0.26, 0.12], [0.24, 0.5], [0.36, 0.75], [0.34, 0.8], [0.2, 0.78]], 24).translate(-3.9, 2.75, 0), 'brass'));
  pieces.push(ink(turned(curve([[0.42, 0], [0.4, 0.2], [0.26, 0.42], [0, 0.5]], 4), 24).translate(-1.7, 2.92, 0), 'brass'));
  pieces.push(ink(block(9.4, 0.36, 2.7, { bevel: 0.08 }).translate(-0.6, 0.16, 0), 'bottle'), ink(block(9.4, 0.08, 2.86, { bevel: 0.03 }).translate(-0.6, 0.5, 0), 'paper'));
  pieces.push(ink(plate([[0, 0], [1.5, 0], [1.5, 0.75], [0.7, 0.75]], 2.5, { bevel: 0.06 }).translate(-6.0, -0.62, 0), 'bottle'));
  for (const s of [-1, 1]) {
    for (const [x, r] of [[-2.6, 0.82], [-0.7, 0.82], [1.2, 0.82], [-4.3, 0.46]] as const) {
      const face = (g: BufferGeometry) => g.rotateX((s * Math.PI) / 2).translate(x, -1.08 + r, s * 1.12);
      pieces.push(ink(face(turned([[r - 0.14, -0.08], [r, -0.08], [r, 0.08], [r - 0.12, 0.1], [r - 0.14, 0.04]], 32)), 'brass'), ink(face(turned([[0, 0.12], [r * 0.22, 0.12], [r * 0.26, 0.02], [r - 0.13, 0.0], [r - 0.13, -0.05], [0, -0.05]].map(([a, c]) => [a!, c!] as [number, number]).reverse(), 32)), 'vermilion'));
    }
    pieces.push(ink(block(4.1, 0.16, 0.08, { bevel: 0.03 }).translate(-0.7, -0.62, s * 1.3), 'brass'));
  }
  pieces.push(ink(crease(new SphereGeometry(0.24, 18, 12), Math.PI).translate(-5.05, 2.6, 0), 'glow'));
  return join(...pieces);
}

export type Hat = 'bowler' | 'cloche' | 'boater' | 'cap' | 'topper' | 'scarf' | 'bun';
/**
 * A person: hat, egg, coat. Faces +x, seated, with the seat at y = 0. No eyes and no
 * mouth. Feeling comes from the lean of the coat and the angle of the hat.
 */
export function person(hat: Hat, skin: InkName, coat: InkName | LiveryName, trim: InkName | LiveryName, hair: InkName, nod = 0): BufferGeometry {
  const all = Math.PI;
  const body = [
    ink(turned(curve([[0.35, -0.2], [0.36, 0.04], [0.325, 0.28], [0.285, 0.46], [0.2, 0.575], [0.09, 0.64]], 4), 32).scale(0.72, 1, 1.18), coat, { tone: (p) => (p.y - 0.3) * 0.5 }),
  ];
  const collar = ink(turned([[0.1, 0.57], ...curve([[0.235, 0.56], [0.19, 0.615], [0.135, 0.7]], 3), [0.115, 0.695], [0.1, 0.62]], 28, Math.PI * 1.66).rotateY(-Math.PI / 2), trim);
  const top: BufferGeometry[] = [];
  top.push(ink(turned([[0.072, -0.14], [0.066, 0.06]], 14), skin, { tone: -0.35 }));
  top.push(ink(crease(new SphereGeometry(0.15, 24, 16).scale(0.98, 1.2, 0.86), all).translate(0.02, 0.13, 0), skin));
  top.push(ink(plate([[-0.01, -0.02], [-0.01, 0.13], [0.078, -0.005]], 0.05, { bevel: 0.014 }).translate(0.15, 0.07, 0), skin));
  for (const s of [-1, 1]) top.push(ink(crease(new SphereGeometry(0.043, 12, 9).scale(0.8, 1.3, 0.62), all).translate(-0.012, 0.09, s * 0.142), skin));
  const cap = (reach: number, tilt: number) => crease(new SphereGeometry(0.163, 24, 12, 0, Math.PI * 2, 0, reach).scale(0.98, 1.17, 0.9).rotateZ(tilt), all).translate(0.005, 0.14, 0);
  if (hat !== 'scarf') top.push(ink(cap(hat === 'cloche' || hat === 'bun' ? 1.95 : 1.7, 0.5), hair, { tone: (p) => Math.cos(p.z * 95) * 0.3 }));
  if (hat === 'bun') top.push(ink(crease(new SphereGeometry(0.085, 16, 12), all).translate(-0.13, 0.27, 0), hair));
  const y = 0.2;
  const put = (g: BufferGeometry) => g.rotateZ(-0.12).translate(0.01, y, 0);
  const brim = (r: number, lift: number) => turned([[0.1, 0.0], ...curve([[r * 0.7, 0.006], [r * 0.95, lift * 0.6], [r, lift]], 3), [r * 0.97, lift + 0.018], [0.16, 0.03]], 32);
  if (hat === 'bowler') top.push(
    ink(put(brim(0.275, 0.05)), 'navy'),
    ink(put(turned([[0.172, 0.02], ...curve([[0.18, 0.1], [0.155, 0.2], [0.09, 0.25], [0, 0.262]], 4)], 30)), 'navy'),
    ink(put(turned([[0.174, 0.025], [0.185, 0.03], [0.187, 0.085], [0.176, 0.09]], 30)), trim));
  if (hat === 'boater') top.push(
    ink(put(turned([[0.1, 0.0], [0.315, 0.0], [0.315, 0.03], [0.17, 0.034]], 36)), 'wheat'),
    ink(put(turned([[0.172, 0.02], [0.17, 0.155], [0.155, 0.172], [0, 0.174]], 32)), 'wheat'),
    ink(put(turned([[0.172, 0.032], [0.181, 0.036], [0.18, 0.1], [0.171, 0.104]], 32)), trim));
  if (hat === 'topper') top.push(
    ink(put(brim(0.275, 0.05)), 'navy'),
    ink(put(turned([[0.168, 0.02], ...curve([[0.162, 0.12], [0.16, 0.24], [0.182, 0.38]], 4), [0.172, 0.397], [0, 0.398]], 32)), 'navy'),
    ink(put(turned([[0.168, 0.03], [0.176, 0.034], [0.172, 0.1], [0.163, 0.104]], 32)), trim));
  if (hat === 'cloche') top.push(
    ink(turned([...curve([[0.245, -0.075], [0.205, 0.0], [0.184, 0.07], [0.176, 0.14], [0.13, 0.22], [0.06, 0.252], [0, 0.257]], 4)], 32).rotateZ(0.12).translate(0.005, y - 0.02, 0), trim),
    ink(turned([[0.192, 0.028], [0.2, 0.033], [0.189, 0.095], [0.18, 0.1]], 32).rotateZ(0.12).translate(0.005, y - 0.02, 0), coat),
    ink(crease(new SphereGeometry(0.055, 14, 10).scale(1, 1, 0.55), all).translate(0.02, y + 0.05, 0.2), coat));
  if (hat === 'cap') top.push(
    ink(put(turned(curve([[0.168, 0], [0.225, 0.055], [0.205, 0.12], [0.1, 0.165], [0, 0.172]], 4), 30).scale(1.1, 1, 0.98).translate(-0.02, 0, 0)), trim),
    ink(put(plate(new Shape().absarc(0, 0, 0.17, -1.25, 1.25, false), 0.03, { bevel: 0.01 }).rotateX(-Math.PI / 2).translate(0.09, 0.02, 0)), trim));
  if (hat === 'scarf') top.push(
    ink(crease(new SphereGeometry(0.187, 26, 16, 0, Math.PI * 2, 0, 2.25).scale(0.98, 1.17, 0.92).rotateZ(0.52), all).translate(-0.01, 0.145, 0), trim),
    ink(plate(curve([[0, 0.02], [0.1, -0.17], [0, -0.14], [-0.1, -0.17], [0, 0.02]], 3), 0.05, { bevel: 0.01 }).rotateY(Math.PI / 2).translate(-0.17, -0.0, 0), trim));
  return join(...body, collar, ...top.map((g) => g.rotateZ(nod).translate(nod * -0.2, 0.8, 0)));
}

/** Hood lamp hanging from y = drop above, mouth at y = 0. */
export function lamp(drop: number): BufferGeometry {
  return join(
    ink(turned([[0.72, 0], [0.7, 0.05], [0.42, 0.24], [0.2, 0.36], [0.13, 0.62], [0.05, 0.68]], 22), 'bottle'),
    ink(turned([[0, -0.1], [0.24, -0.06], [0.34, 0.06], [0, 0.1]], 16), 'glow'),
    ink(rod([[0, 0.6, 0], [0, drop, 0]], 0.03, { sides: 5 }), 'navy'),
  );
}

/** Tall arched window wall panel, w by h, facing +z. */
export function archPanel(w: number, h: number): BufferGeometry {
  const open = (inset: number) => {
    const r = w * 0.34 - inset; const p = new Path();
    p.moveTo(-r, 4.2 + inset); p.lineTo(-r, h - 3 - w * 0.34); p.absarc(0, h - 3 - w * 0.34, r, Math.PI, 0, true); p.lineTo(r, 4.2 + inset); p.closePath(); return p;
  };
  const r = w * 0.34;
  const glass = new Shape(open(0).getPoints(12));
  const bars: BufferGeometry[] = [];
  for (const x of [-r / 2, 0, r / 2]) bars.push(ink(block(0.12, h - 8, 0.12, { bevel: 0.02 }).translate(x, 4.2, 0.05), 'navy'));
  for (let y = 6.2; y < h - 5; y += 2.4) bars.push(ink(block(r * 2, 0.12, 0.12, { bevel: 0.02 }).translate(0, y, 0.05), 'navy'));
  return join(
    ink(plate([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0.5, { holes: [open(0)], bevel: 0.0, steps: 12 }), 'navy', { tone: -0.6 }),
    ink(plate(glass, 0.05, { bevel: 0, steps: 12 }).translate(0, 0, -0.2), 'dusk', { tone: (p) => (p.y / h) * 1.2 - 1.15 }),
    ...bars,
    ink(block(0.7, h, 0.8, { bevel: 0.12 }).translate(-w / 2, 0, 0.4), 'navy'),
    ink(block(1.1, 1.2, 1.3, { bevel: 0.12, taper: 0.8 }).translate(-w / 2, 0, 0.4), 'navy'),
  );
}

/** The painted sky: a cloth that curves round at both ends. */
export function cyclorama(half: number, radius: number, bottom: number, top: number, z: number, sunAt: [number, number], sunR: number): BufferGeometry {
  const run = half * 2, arc = (Math.PI / 2) * radius, total = run + arc * 2;
  const at = (u: number): [number, number] => {
    let d = u * total;
    if (d < arc) { const a = d / radius; return [-half - radius * Math.cos(a), z + radius - radius * Math.sin(a)]; }
    d -= arc;
    if (d < run) return [-half + d, z];
    d -= run; const a = d / radius; return [half + radius * Math.sin(a), z + radius - radius * Math.cos(a)];
  };
  const bands: [number, number, InkName, InkName][] = [
    [0, 0.2, 'skyEdge', 'skyEdge'], [0.2, 0.36, 'skyEdge', 'skyWarm'], [0.36, 0.52, 'skyWarm', 'skyLow'],
    [0.52, 0.72, 'skyLow', 'skyMid'], [0.72, 1, 'skyMid', 'skyHigh'],
  ];
  const pieces = bands.map(([a, b, from, to]) => {
    const g = sheet(48, 8, (u, v) => { const [x, zz] = at(Math.min(1, Math.max(0, u))); return [x, bottom + (top - bottom) * (a + (b - a) * (1 - v)), zz]; });
    return ink(g, from, { to, blend: (p) => { const t = ((p.y - bottom) / (top - bottom) - a) / (b - a); return from === to ? 0 : Math.max(0, (t - 0.38) / 0.62); } });
  });
  const sun = ink(plate(new Shape().absarc(0, 0, sunR, 0, Math.PI * 2, false), 0.06, { bevel: 0.0, steps: 40 }).translate(sunAt[0], sunAt[1], z + 0.12), 'glow');
  const batten = ink(rod(Array.from({ length: 40 }, (_, i) => { const [x, zz] = at(i / 39); return [x, top, zz] as const; }), 0.16, { sides: 6 }), 'timber');
  const foot = ink(rod(Array.from({ length: 40 }, (_, i) => { const [x, zz] = at(i / 39); return [x, bottom, zz] as const; }), 0.12, { sides: 6 }), 'timber');
  return join(...pieces, sun, batten, foot);
}
void Vector3;
