/** What every run of the strip rests on, so that all four look alike. */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate, turned } from '../kit.ts';
import { BAY, RAIL } from '../measures.ts';
import { bolts } from './machine-parts.ts';
import { RUN, SHED } from './shed-measures.ts';

/** Posts stand behind the strip at every second gap between bays. */
export const POSTS = [0, 8, 16, 24, 32, 40] as const;
export const POST_Z = -4.25;

/** Cross beams lie here. None may lie at the ends, because there every run goes round a wheel, and the spokes sweep through. */
export const BEAMS = [4, 8, 16, 24, 32] as const;

/**
 * A rail in front of the strip and one behind. `up` is 1 for upright land and -1 for hanging. Over
 * hanging land the shaker's beaters stand behind the front rail, so that one is only as tall as its flange.
 */
export function rails(level: number, up: 1 | -1, from = 0, to = RUN, z = RAIL.z, middle = 0): BufferGeometry[] {
  const top = level + up * RAIL.foot;
  const pieces: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const at = middle + side * (z + 0.2);
    const slim = up < 0 && side > 0;
    const web = (x: number, long: number) => ink(block(long, 0.3, 0.2, { bevel: 0.03 }).translate(x, up > 0 ? top - 0.42 : top + 0.12, at), 'bottle', { tone: -0.1 });
    // A beam with a flange on top, where the machines stand.
    pieces.push(
      ink(block(to - from + 0.5, 0.13, 0.42, { bevel: 0.03 }).translate((from + to) / 2, up > 0 ? top - 0.13 : top, at), 'bottle', { tone: 0.2 }),
      // A slim rail hangs from the cross beams instead.
      ...(slim ? BEAMS.filter((x) => x >= from && x <= to).map((x) => web(x, 0.3)) : [web((from + to) / 2, to - from + 0.4)]),
    );
    // Brass studs mark where one bay ends and the next begins.
    for (let x = from; x <= to + 0.01; x += BAY) {
      pieces.push(ink(turned([[0.13, 0], [0.13, 0.05], [0.07, 0.1], [0, 0.1]], 10).rotateX((side * Math.PI) / 2).translate(x, top - up * (slim ? 0.065 : 0.27), at + side * (slim ? 0.2 : 0.1)), 'brass'));
    }
  }
  return pieces;
}

/** Under the strip, or over it where it hangs, from the posts to the front rail. */
export function crossBeams(level: number, up: 1 | -1): BufferGeometry[] {
  const y = level + up * (RAIL.foot - 0.42);
  const beam = (x: number, back: number, front: number) =>
    ink(block(0.3, 0.32, front - back, { bevel: 0.05 }).translate(x, up > 0 ? y - 0.32 : y, (back + front) / 2), 'bottle', { tone: -0.05 });
  return [
    ...BEAMS.map((x) => beam(x, -4.4, 3.7)),
    // At the ends only a stub, from the post to the rear rail.
    ...POSTS.filter((x) => x === 0 || x === RUN).map((x) => beam(x, -4.4, -3.56)),
  ];
}

/** A slender post from the cellar floor up to a run. */
export function post(x: number, level: number, z = POST_Z): BufferGeometry {
  const height = level + RAIL.foot - 0.4 - SHED.cellar;
  return join(
    ink(block(0.36, height, 0.36, { bevel: 0.07 }).translate(x, SHED.cellar, z), 'bottle', { tone: -0.05 }),
    ink(block(1.15, 0.36, 1.15, { bevel: 0.1, taper: 0.8 }).translate(x, SHED.cellar, z), 'bottle', { tone: 0.15 }),
    ink(plate([[-0.18, 0], [0.18, 0], [0.18, -0.3], [-0.18, -0.3]], 0.42, { bevel: 0.04 }).translate(x, level + RAIL.foot - 0.4, z), 'bottle', { tone: 0.2 }),
    bolts(4, 0.36, 0.06, 0).rotateX(-Math.PI / 2).translate(x, SHED.cellar + 0.36, z),
  );
}
