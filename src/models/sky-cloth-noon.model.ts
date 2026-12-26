/**
 * The second sky: noon, with fair-weather clouds. It is let down in front of the morning when the Undercroft opens.
 * From the seat in the carriage no cloud may be cut off by a window, so all but one hang above what the windows show.
 */
import type { BufferGeometry } from 'three';
import { arc } from './parts/ironwork.ts';
import { TOP, letDown, patch } from './parts/sky.ts';
import type { Bands } from './parts/sky.ts';
import type { BuildModel } from './types.ts';

const FORWARD = 0.14;

/** The haze lies low at noon, and most of the cloth is blue. */
const SKY: Bands = [
  [0, 0.1, 'noonEdge', 'noonEdge'],
  [0.1, 0.22, 'noonEdge', 'noonWarm'],
  [0.22, 0.38, 'noonWarm', 'noonLow'],
  [0.38, 0.62, 'noonLow', 'noonMid'],
  [0.62, 1, 'noonMid', 'noonHigh'],
];

/** Middle, underside, width, and how big each of its heads is. */
const CLOUDS: readonly (readonly [x: number, y: number, width: number, heads: readonly number[]])[] = [
  [20.5, 11.8, 7.5, [0.8, 1.2, 1.5, 1.1, 0.7]],
  [43, 9.4, 6, [0.8, 1.3, 1.1, 0.7]],
  [28.6, 7.2, 4.2, [0.8, 1.2, 0.8]],
  [47.2, 6.6, 3.2, [0.8, 1.1, 0.7]],
  [15.9, 6.9, 3, [0.7, 1.1, 0.8]],
  // The one that the passengers see, whole in the middle window beside the sun.
  [36.3, 2.75, 2.1, [0.75, 1.1, 0.7]],
];

/** A flat underside and a few round heads. */
function cloud(x: number, y: number, width: number, heads: readonly number[]): [number, number][] {
  const outline: [number, number][] = [[x + width / 2, y]];
  const step = width / heads.length;
  for (let i = heads.length - 1; i >= 0; i--) {
    const middle = x - width / 2 + step * (i + 0.5);
    outline.push(...arc(middle, y + heads[i]! * step * 0.35, step * 0.62 * heads[i]!, i === heads.length - 1 ? -20 : 20, i === 0 ? 200 : 160, 7));
  }
  outline.push([x - width / 2, y]);
  return outline;
}

function clouds(): BufferGeometry[] {
  return CLOUDS.flatMap(([x, y, width, heads]) => [
    // The underside is a strip of shade, like a second print a little lower.
    patch([[x - width / 2, y - width * 0.035], [x + width / 2, y - width * 0.035], [x + width / 2 - 0.1, y + width * 0.05], [x - width / 2 + 0.1, y + width * 0.05]], 'skyCloudShade', FORWARD + 0.04),
    patch(cloud(x, y, width, heads), 'skyCloud', FORWARD + 0.05),
  ]);
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: letDown({
    sky: SKY,
    forward: FORWARD,
    painted: clouds(),
    // On the other side of each rope than the bags of the morning, and the two at the ends further in, behind the cloth.
    // None lower than the lowest of the morning's: below that a bag hangs in the light of the stage, and prints orange.
    bag: (rope) => ({ reach: rope === 0 ? 2 : rope === 6 ? -2 : -0.9, low: TOP + 1.2 + ((rope * 3 + 2) % 4) * 0.45 }),
  }),
  // In the model room the cloth fills the picture, and its ropes and sandbags come along.
  firstLook: { beside: ['hauling', 'weights'] },
});

export default build;
