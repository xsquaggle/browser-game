/**
 * A dust sheet over a machine. The cloth is worked out from the machine's own shape, so that its
 * outline tells what comes next. Give it the machine's `build` function.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { ink, join } from '../kit.ts';
import { surface } from './ironwork.ts';
import type { BuildModel } from '../types.ts';

/** The machine's lowest part shows this far under the hem. */
const PEEK = 0.35;
/** How steeply the cloth falls away from what holds it up: metres down for one metre out. */
const STEEP = 6;
/** Air between the machine and the cloth. */
const AIR = 0.3;
const GRID = 0.2;
/** One fold for this many metres around the hem, drawn as four strips. */
const FOLD = 1.9;

/** The highest point of the machine in every square of a grid, seen from above, and the lowest of all. */
function peaks(build: BuildModel): { held: Vector3[]; lowest: number } {
  const highest = new Map<string, Vector3>();
  let lowest = 0;
  const [a, b, c, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (const part of build().parts) {
    const position = part.geometry.getAttribute('position');
    const index = part.geometry.index;
    const count = index?.count ?? position.count;
    const read = (to: Vector3, i: number) => {
      to.fromBufferAttribute(position, index ? index.getX(i) : i);
      if (part.rotation) to.applyEuler(part.rotation);
      if (part.position) to.add(part.position);
    };
    for (let i = 0; i < count; i += 3) {
      read(a, i);
      read(b, i + 1);
      read(c, i + 2);
      const steps = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / GRID));
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          p.copy(a).multiplyScalar(1 - (u + v) / steps).addScaledVector(b, u / steps).addScaledVector(c, v / steps);
          lowest = Math.min(lowest, p.y);
          const key = `${Math.round(p.x / GRID)},${Math.round(p.z / GRID)}`;
          const known = highest.get(key);
          if (!known) highest.set(key, p.clone());
          else if (p.y > known.y) known.copy(p);
        }
      }
    }
  }
  return { held: [...highest.values()], lowest };
}

export function drape(build: BuildModel): BufferGeometry {
  const { held, lowest } = peaks(build);
  const hemline = lowest + PEEK;
  const height = (x: number, z: number): number => {
    let top = -Infinity;
    for (const q of held) top = Math.max(top, q.y - STEEP * Math.max(0, Math.hypot(x - q.x, z - q.z) - AIR));
    return top + AIR;
  };
  /** From the middle outwards to where the cloth reaches the hem, and to where it starts to fall there. */
  const reach = (angle: number): { hem: number; shoulder: number } => {
    const step = 0.06;
    const along = (i: number) => height(Math.cos(angle) * step * i, -Math.sin(angle) * step * i);
    let hem = 120;
    while (hem > 1 && along(hem) < hemline) hem--;
    let shoulder = hem;
    while (shoulder > 1 && (along(shoulder - 1) - along(shoulder)) / step > STEEP * 0.35) shoulder--;
    return { hem: (hem + 1) * step, shoulder: shoulder * step };
  };
  // Folds are counted along the hem, not by angle, so that they are equally wide on all sides.
  const rough = Array.from({ length: 361 }, (_, i) => {
    const angle = (i / 360) * Math.PI * 2;
    const r = reach(angle).hem;
    return [angle, Math.cos(angle) * r, Math.sin(angle) * r] as const;
  });
  const along = [0];
  for (let i = 1; i < rough.length; i++) along.push(along[i - 1]! + Math.hypot(rough[i]![1] - rough[i - 1]![1], rough[i]![2] - rough[i - 1]![2]));
  const total = along[360]!;
  const columns = Math.round(total / FOLD) * 4;
  const spokes = Array.from({ length: columns + 1 }, (_, i) => {
    const way = ((i % columns) / columns) * total;
    const k = Math.min(359, along.findIndex((d) => d > way) - 1);
    const angle = rough[k]![0] + ((way - along[k]!) / (along[k + 1]! - along[k]!)) * (Math.PI / 180);
    return { angle, ...reach(angle), crest: [0.6, 1, 0.6, -1][i % 4]! };
  });
  const tones: number[] = [];
  /** Part of the cloth between two shares, where 1 is the shoulder and 2 is the hem. */
  const part = (rows: readonly number[]) =>
    surface(columns, rows.length - 1, (u, v) => {
      const { angle, hem, shoulder, crest } = spokes[Math.round(u * columns)]!;
      const share = rows[rows.length - 1 - Math.round(v * (rows.length - 1))]!;
      const r = share <= 1 ? shoulder * share : shoulder + (hem - shoulder) * (share - 1);
      const [x, z] = [Math.cos(angle) * r, -Math.sin(angle) * r];
      // Folds open towards the hem.
      const down = Math.max(0, share - 1);
      const out = crest * 0.26 * down;
      tones.push(crest < 0 ? -0.75 * down : -0.14);
      return [x + Math.cos(angle) * out, share === 2 ? hemline : Math.max(hemline, height(x, z)), z - Math.sin(angle) * out];
    });
  const toned = (rows: readonly number[]) => {
    tones.length = 0;
    const geometry = part(rows);
    let next = 0;
    return ink(geometry, 'paper', { tone: () => tones[next++]! });
  };
  return join(toned([0.02, 0.3, 0.55, 0.75, 0.9, 1]), toned([1, 1.2, 1.4, 1.6, 1.8, 2]));
}

/** The model of a dust sheet for that machine, with the same origin. */
export const sheeted = (build: BuildModel): BuildModel => () => ({
  class: 'fixture',
  parts: [{ name: 'sheet', material: 'solid', geometry: drape(build) }],
});
