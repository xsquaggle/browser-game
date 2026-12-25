/** Signs in capitals, drawn with one even stroke like the lettering of the old railway posters. */
import type { BufferGeometry } from 'three';
import { ink, join } from '../kit.ts';
import type { InkName } from '../../techart/style/inks.ts';
import { arc, surface } from './ironwork.ts';

type Stroke = readonly (readonly [x: number, y: number])[];

/** Strokes in a box one unit high, with x from 0. Round letters are true circles, as in a geometric typeface. */
const LETTERS: Record<string, readonly Stroke[]> = {
  A: [[[0, 0], [0.39, 1]], [[0.39, 1], [0.78, 0]], [[0.14, 0.32], [0.64, 0.32]]],
  C: [arc(0.5, 0.5, 0.5, 48, 312, 18)],
  E: [[[0.52, 1], [0, 1], [0, 0], [0.52, 0]], [[0, 0.52], [0.46, 0.52]]],
  F: [[[0.5, 1], [0, 1], [0, 0]], [[0, 0.5], [0.44, 0.5]]],
  I: [[[0, 0], [0, 1]]],
  L: [[[0, 1], [0, 0], [0.48, 0]]],
  N: [[[0, 0], [0, 1]], [[0, 1], [0.7, 0]], [[0.7, 0], [0.7, 1]]],
  O: [arc(0.5, 0.5, 0.5, 0, 360, 24)],
  R: [[[0, 0], [0, 1], [0.27, 1], ...arc(0.27, 0.74, 0.26, 80, -80, 8), [0.27, 0.48], [0, 0.48]], [[0.26, 0.48], [0.56, 0]]],
  S: [[...arc(0.28, 0.75, 0.25, 40, 270, 12), ...arc(0.28, 0.25, 0.25, 80, -140, 12)]],
  V: [[[0, 1], [0.38, 0]], [[0.38, 0], [0.76, 1]]],
  Y: [[[0, 1], [0.36, 0.44]], [[0.36, 0.44], [0.72, 1]], [[0.36, 0.5], [0.36, 0]]],
};
/** Between two letters and between two words, in letter heights. */
const GAP = 0.27;
const SPACE = 0.72;
/** Pairs whose slopes leave a hole between them stand closer. */
const CLOSER: Readonly<Record<string, number>> = { EA: 0.08, LY: 0.16, AY: 0.16, VA: 0.16, AV: 0.16 };

/** Whether a stroke is one straight line that leans. Its ends are cut level, like the feet of an A. */
const leans = (line: Stroke): boolean => line.length === 2 && line[0]![0] !== line[1]![0] && line[0]![1] !== line[1]![1];

/** A flat band along a line, facing +z. Corners are sharp, so a line must not turn back on itself. */
function band(line: Stroke, width: number): BufferGeometry {
  const last = line.length - 1;
  const closed = Math.hypot(line[0]![0] - line[last]![0], line[0]![1] - line[last]![1]) < 1e-6;
  const way = (i: number): [number, number] => {
    const [a, b] = [line[i]!, line[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  };
  const sides = line.map(([x, y], i) => {
    const before = way(i > 0 ? i - 1 : closed ? last - 1 : 0);
    const after = way(i < last ? i : closed ? 0 : last - 1);
    if (leans(line)) return [x, y, -width / 2 / after[1], 0] as const;
    const [nx, ny] = [-(before[1] + after[1]), before[0] + after[0]];
    const size = (nx * nx + ny * ny) / 2;
    return [x, y, (nx * width) / 2 / size, (ny * width) / 2 / size] as const;
  });
  return surface(last, 1, (u, v) => {
    const [x, y, nx, ny] = sides[Math.round(u * last)]!;
    const side = v * 2 - 1;
    return [x + nx * side, y + ny * side, 0];
  });
}

/** One line of text, `height` high, centred on x = 0 and standing on y = 0. */
export function lettering(text: string, height: number, name: InkName, weight = 0.15): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  let x = 0;
  let before = '';
  for (const letter of text) {
    x -= CLOSER[before + letter] ?? 0;
    before = letter;
    if (letter === ' ') {
      x += SPACE - GAP;
      continue;
    }
    const strokes = LETTERS[letter];
    if (!strokes) throw new Error(`No letter "${letter}". Draw it in src/models/parts/lettering.ts`);
    // Strokes run along the middle of the line, so the letter is drawn a little smaller than its box,
    // except for the ends of upright strokes, which reach its edges.
    const inside = 1 - weight;
    const place = (stroke: Stroke): Stroke => stroke.map(([a, b], i) => {
      const [nextX, nextY] = stroke[i === 0 ? 1 : i - 1]!;
      const upright = (i === 0 || i === stroke.length - 1) && (nextX === a || leans(stroke)) && nextY !== b;
      return [x + a * inside, upright && b === 0 ? 0 : upright && b === 1 ? 1 : weight / 2 + b * inside];
    });
    pieces.push(...strokes.map((stroke) => ink(band(place(stroke), weight), name, { tone: name === 'paper' ? 0.12 : -0.5 })));
    x += Math.max(...strokes.flat().map(([a]) => a)) * inside + GAP;
  }
  return join(...pieces).translate(-(x - GAP) / 2, 0, 0).scale(height, height, 1);
}
