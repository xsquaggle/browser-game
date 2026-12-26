/**
 * The third sky: evening, with the first stars. It is let down in front of the noon after the splice. Its palest
 * band reaches above the locomotive's hats from every place in the shed, and is rose. Yellow is brass and the sun,
 * and from the seat apricot was the morning once more: a player who sits there after the splice has to see that
 * the day has moved on. So the boiler, the hats and the sun keep their edge.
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
 * Long bars of cloud: middle, height, width, thickness. The first four are for the shed. None of them hangs under
 * the sun's wire, where the sun slides to when the player leaves the carriage: a bar over the sun is a lampshade.
 * The last four are for the seat, low in the three windows and behind the train from the shed. Art direction set
 * them: a single small one beside the sun was a flying saucer.
 */
const BARS: readonly (readonly [number, number, number, number])[] = [
  [42.5, 9.6, 13, 0.9], [31, 11.3, 7, 0.55], [46.5, 7.3, 6, 0.5], [22.5, 13.1, 7.5, 0.55], [38.6, 3.55, 6.4, 0.42], [36.9, 2.75, 3.6, 0.3], [27.2, 3.3, 5.4, 0.4], [46.2, 3.7, 6, 0.42],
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
  firstLook: { beside: ['hauling', 'weights'] },
});

export default build;
