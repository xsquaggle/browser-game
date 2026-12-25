/** The small poster of a scene: on tickets, on postcards and as the icon of every scene. */
import type { Icon, IconInk } from '../icon.ts';
import { box, conifer, disc, ring, shape, sheep, spokes } from './shapes.ts';

export interface SceneParts {
  hill?: boolean;
  grass?: boolean;
  trees?: boolean;
  houses?: boolean;
  sheep?: boolean;
  snow?: boolean;
  /** How many of its six parts the station has. */
  station?: number;
}

const HILL = 'M-2 66V52C6 50 10 24 32 24S58 50 66 52V66Z';
const HILL_SHADE = 'M32 24C54 24 58 50 66 52V66H40C46 50 44 30 32 24Z';
/** The same hill in front of another, with a foot that runs out over it. */
const HILL_IN_FRONT = 'M-20 66C2 60 10 24 32 24S58 50 66 52V66Z';
const FLAT = 'M-2 66V44Q32 38 66 44V66Z';
const FLAT_SHADE = 'M-2 66V56Q32 48 66 58V66Z';

/** Height of the ground, in the picture's own units from the top. */
function groundAt(x: number, hill: boolean): number {
  if (!hill) return 43 - 2 * (1 - ((x - 32) / 32) ** 2);
  const away = Math.min(1, Math.abs(x - 32) / 30);
  return 24 + 27 * away * away * (3 - 2 * away);
}

/** One thing in the picture, and which parts of the scene it stands for. */
export interface SceneLayer {
  of: readonly Exclude<keyof SceneParts, 'station'>[];
  shapes: Icon;
}

/** The picture from back to front. */
export function sceneLayers({ hill = false, grass = true, trees = false, houses = false, sheep: flock = false, snow = false, station = 0 }: SceneParts): SceneLayer[] {
  const stand = (x: number, down = 2) => groundAt(x, hill) + down;
  const sky: [IconInk, string][] = [['sky', box(0, 0, 64, 64)]];
  if (!snow) sky.push(['wheat', disc(51, 12, 6)]);
  const layers: SceneLayer[] = [{ of: [], shapes: sky }];

  if (trees) {
    const spots: [number, number][] = houses ? [[9, 24], [55, 22]] : flock ? [[11, 25], [24, 20], [54, 22]] : [[11, 24], [27, 29], [42, 25], [55, 21]];
    const shapes: [IconInk, string][] = [['pine', spots.map(([x, height]) => conifer(x, stand(x), height)).join('')]];
    if (snow) shapes.push(['paper', spots.map(([x, height]) => shape([x, stand(x) - height], [x + height * 0.16, stand(x) - height * 0.7], [x - height * 0.16, stand(x) - height * 0.7])).join('')]);
    layers.push({ of: ['trees'], shapes });
  }

  const light: IconInk = snow ? 'paper' : grass ? 'lime' : 'paper';
  const shade: IconInk = snow ? 'lilac-light' : grass ? 'meadow' : 'paper-dark';
  layers.push({ of: hill ? ['hill', 'grass'] : ['grass'], shapes: [[light, hill ? HILL : FLAT], [shade, hill ? HILL_SHADE : FLAT_SHADE]] });

  if (station > 0) layers.push({ of: [], shapes: stationPicture(station) });
  if (houses) {
    const shapes: [IconInk, string][] = [];
    for (const [x, size] of [[26, 1], [41, 0.82]] as const) {
      const y = stand(x, 5);
      shapes.push(['paper', box(x - 7 * size, y - 9 * size, 14 * size, 10 * size)]);
      shapes.push(['navy', box(x - 3 * size, y - 6 * size, 4 * size, 7 * size)]);
      shapes.push([snow ? 'paper' : 'vermilion', shape([x - 9 * size, y - 9 * size], [x - 4 * size, y - 17 * size], [x + 4 * size, y - 17 * size], [x + 9 * size, y - 9 * size])]);
      if (snow) shapes.push(['vermilion', box(x - 9 * size, y - 10 * size, 18 * size, 2.4 * size)]);
    }
    layers.push({ of: ['houses'], shapes });
  }
  if (flock) {
    const shapes: [IconInk, string][] = [];
    for (const [x, y, size] of hill ? ([[20, 50, 15], [40, 58, 18]] as const) : ([[18, 57, 18], [42, 60, 20]] as const)) {
      const { wool, dark } = sheep(x, y, size);
      shapes.push(['navy', dark], ['paper', wool]);
    }
    layers.push({ of: ['sheep'], shapes });
  }
  return layers;
}

/** The station as far as it has been built: platform, bench, lamps, waiting room, clock, name board. */
export function stationPicture(parts: number): [IconInk, string][] {
  const built: [IconInk, string][][] = [
    [['paper', box(2, 48, 60, 7)], ['bottle', box(2, 55, 60, 5)]],
    [['navy', box(44, 41, 13, 2.5) + box(45, 43, 2, 5) + box(54, 43, 2, 5)]],
    [['navy', box(5, 28, 2, 20) + box(57, 28, 2, 20)], ['brass', disc(6, 27, 3.4) + disc(58, 27, 3.4)]],
    [
      ['lilac-light', box(17, 30, 25, 18)],
      ['navy', box(21, 37, 6, 11) + box(31, 36, 7, 6)],
      ['vermilion', shape([13, 31], [18, 20], [41, 20], [46, 31])],
    ],
    [['vermilion', shape([22, 13], [29.5, 7], [37, 13])], ['paper', box(24, 13, 11, 12)], ['navy', disc(29.5, 18.5, 4)], ['paper', disc(29.5, 18.5, 2.6)]],
    [['bottle', box(10, 40, 2, 14) + box(38, 40, 2, 14) + box(8, 40, 34, 10)], ['paper', box(10, 42, 30, 6)], ['navy', box(14, 44, 22, 2)]],
  ];
  return built.slice(0, parts).flat();
}

export function scenePicture(parts: SceneParts): Icon {
  return sceneLayers(parts).flatMap(({ shapes }) => shapes);
}

/** Only the land of a scene, without its sky. */
export function landPicture(parts: SceneParts): Icon {
  return sceneLayers(parts).slice(1).flatMap(({ shapes }) => shapes);
}

/** The same scene twice as wide, for a postcard: the land goes on, and there is still one sun. */
export function widePicture(parts: SceneParts): Icon {
  const [, ...layers] = scenePicture(parts);
  return [['sky', box(0, 0, 128, 64)], ...layers.flatMap(([ink, path]): Icon => {
    if (ink === 'wheat') return [[ink, path]];
    // Flat ground is one long line. Hills come one after the other.
    if (path === FLAT) return [[ink, 'M-2 66V44Q62 38 130 44V66Z']];
    if (path === FLAT_SHADE) return [[ink, 'M-2 66V56Q62 48 130 58V66Z']];
    return [[ink, path], [ink, path === HILL ? HILL_IN_FRONT : path, 62]];
  })];
}

/** The window that every ticket is about: a pane in the red side of a carriage. */
export const carriageWindow: Icon = [
  ['vermilion', box(4, 6, 56, 52)],
  ['brass', box(4, 50, 56, 4) + box(11, 13, 42, 32)],
  ['sky', box(15, 17, 34, 24)],
  ['lime', 'M15 41V34Q31 24 49 35V41Z'],
];

/** The same from the shed: the way back to it is an arch full of wheels. */
export const shedArch: Icon = [
  ['bottle', 'M4 60V30A28 28 0 0 1 60 30V60Z'],
  ['navy', 'M11 60V31A21 21 0 0 1 53 31V60Z'],
  ['vermilion', ring(32, 38, 14, 9)],
  ['brass', spokes(6, 32, 38, 12, 2.6) + disc(32, 38, 4)],
];
