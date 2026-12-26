/**
 * The third sky: evening, with the first stars. It is let down in front of the noon after the splice. Its palest
 * band reaches above the locomotive's hats from every place in the shed, and is no yellow: brass and the sun are.
 * So the boiler, the hats and the sun keep their edge, and from the seat the sky is one calm colour behind the land.
 */
import type { BufferGeometry } from 'three';
import { arc } from './parts/ironwork.ts';
import { TOP, letDown, patch } from './parts/sky.ts';
import type { Bands } from './parts/sky.ts';
import type { BuildModel } from './types.ts';

const FORWARD = 0.22;

/** The glow is a narrow band over the pale one, and the dark comes far down. */
const SKY: Bands = [
  [0, 0.36, 'eveEdge', 'eveEdge'],
  [0.36, 0.45, 'eveEdge', 'eveWarm'],
  [0.45, 0.56, 'eveWarm', 'eveLow'],
  [0.56, 0.74, 'eveLow', 'eveMid'],
  [0.74, 1, 'eveMid', 'eveHigh'],
];

/**
 * Long bars of cloud: middle, height, width, thickness. None hangs under the sun's wire, where the sun slides to
 * when the player leaves the carriage: a bar over the sun is a lampshade. The last is small and low, whole in the
 * middle window beside the sun, as the noon has its one small cloud there.
 */
const BARS: readonly (readonly [number, number, number, number])[] = [
  [42.5, 9.6, 13, 0.9], [31, 11.3, 7, 0.55], [46.5, 7.3, 6, 0.5], [22.5, 13.1, 7.5, 0.55], [37.3, 3.35, 3.4, 0.34],
];
const STARS: readonly (readonly [number, number, number])[] = [
  [17, 14.6, 0.1], [20.5, 15.1, 0.07], [26, 14.9, 0.08], [31, 13.6, 0.11], [36.5, 14.6, 0.07],
  [40, 13.3, 0.09], [45, 14.4, 0.1], [48.5, 13.0, 0.07], [28.5, 13.9, 0.06], [43, 12.6, 0.06],
];

/** Pointed at both ends, flatter below than above. */
function bar(x: number, y: number, width: number, height: number): [number, number][] {
  return [
    ...Array.from({ length: 13 }, (_, i): [number, number] => { const u = i / 12; return [x + (u - 0.5) * width, y - height * 4 * u * (1 - u) * 0.35]; }),
    ...Array.from({ length: 11 }, (_, i): [number, number] => { const u = 1 - (i + 1) / 12; return [x + (u - 0.5) * width, y + height * 4 * u * (1 - u) * 0.65]; }),
  ];
}

function painted(): BufferGeometry[] {
  return [
    // The sun that has gone still lights them from below.
    ...BARS.flatMap(([x, y, width, height]) => [
      patch(bar(x, y - height * 0.22, width * 0.94, height), 'eveCloudLit', FORWARD + 0.04),
      patch(bar(x, y, width, height), 'eveCloud', FORWARD + 0.05),
    ]),
    ...STARS.map(([x, y, radius]) => patch(arc(x, y, radius * 1.6, 0, 360, 4).slice(0, -1), 'skyCloud', FORWARD + 0.05)),
  ];
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: letDown({
    sky: SKY,
    forward: FORWARD,
    painted: painted(),
    hem: 'eveEdge',
    // Beyond the bags of the morning, and the two at the ends beyond those of the noon.
    bag: (rope) => ({ reach: rope === 0 ? 3.2 : rope === 6 ? -3.2 : 2, low: TOP + 1.3 + ((rope * 7 + 1) % 4) * 0.5 }),
  }),
});

export default build;
