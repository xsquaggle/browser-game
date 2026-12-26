/**
 * A net for one bay of a return run, with the posts it hangs between. Ten in a row tile into one,
 * because neighbours share their posts. It climbs a wall behind the machines and lies low under them.
 *
 * The origin is the lowest point of the net, in the middle of the bay.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, ink, join, rod, turned } from '../kit.ts';
import { BAY } from '../measures.ts';
import { HOIST_RAIL } from './hoist-measures.ts';
import { NET } from './shed-measures.ts';
import type { BuildModel } from '../types.ts';

type Spot = [x: number, y: number, z: number];

/** Above the lowest point: the front rope. Low, so that a machine's drum and its pegs stay in view over it. */
const FRONT = 0.25;

/** `back` and `front` are how far its two ropes hang from the middle of the strip. With `rail`, the hoists' carts run on its rear posts. */
export const netOver = (back: number, front: number, rail = false): BuildModel => () => {
  /** Along the bay and from the back rope to the front one, from there: down a steep wall, then nearly flat. */
  const at = (u: number, v: number): Spot => {
    const wall = Math.max(0, 1 - v / 0.07) ** 1.4;
    const y = Math.max(NET.sag * wall, 0.2 * (1 - v / 0.4), FRONT * ((v - 0.6) / 0.4), 0);
    // Between its posts it hangs a little lower.
    return [(u - 0.5) * (BAY - 0.24), y - NET.sag - 0.12 * 4 * u * (1 - u), v * (back + front)];
  };
  const cord = (points: Spot[], rope: boolean) => ink(rod(points, rope ? 0.075 : 0.05, { sides: 4 }), 'paper', { tone: rope ? -0.1 : -0.5 });
  const cords: BufferGeometry[] = [];
  const steps = [0, 0.02, 0.045, 0.07, 0.4, 0.6, 0.8, 1];
  for (let i = 0; i <= 4; i++) cords.push(cord(steps.map((v) => at(i / 4, v)), i % 4 === 0));
  const across = Math.round((back + front) / 1.15);
  for (let i = 0; i <= across; i++) cords.push(cord([0, 0.25, 0.5, 0.75, 1].map((u) => at(u, i / across)), i % across === 0));
  // One more on the wall, or it has no meshes.
  cords.push(cord([0, 0.25, 0.5, 0.75, 1].map((u) => at(u, 0.03)), false));

  const posts = [-1, 1].flatMap((end) =>
    ([[-back - 0.15, NET.sag], [front + 0.15, FRONT]] as const).flatMap(([z, top]) => {
      const x = (end * BAY) / 2;
      return [
        ink(block(0.3, top + NET.floor, 0.3, { bevel: 0.06 }).translate(x, -NET.floor, z), 'bottle', { tone: -0.05 }),
        rail && z < 0
          ? ink(block(0.46, HOIST_RAIL.top - HOIST_RAIL.thick - top, 0.34, { bevel: 0.05 }).translate(x, top, HOIST_RAIL.z), 'bottle', { tone: 0.2 })
          : ink(turned([[0.06, 0], [0.17, 0.08], [0.21, 0.2], [0.17, 0.32], [0.08, 0.38], [0, 0.39]], 18).translate(x, top, z), 'bottle', { tone: 0.2 }),
      ];
    }),
  );
  if (rail) posts.push(ink(block(BAY, HOIST_RAIL.thick, 0.12, { bevel: 0.025 }).translate(0, HOIST_RAIL.top - HOIST_RAIL.thick, HOIST_RAIL.z), 'brass', { tone: -0.1 }));
  return {
    class: 'fixture',
    // Open.
    firstLook: { seconds: 4 },
    parts: [
      { name: 'posts', material: 'solid', castsShadow: false, geometry: join(...posts) },
      { name: 'net', material: 'solid', castsShadow: false, position: new Vector3(0, NET.sag, -back), geometry: join(...cords) },
    ],
  };
};
