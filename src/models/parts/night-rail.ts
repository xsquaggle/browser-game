/** The rail under which the night carriage hangs, and the brackets that reach forward to it from the cross beams of a run. */
import type { BufferGeometry } from 'three';
import { block, curve, ink, plate } from '../kit.ts';
import { RAIL } from '../measures.ts';
import { BEAMS } from './runs.ts';
import { NIGHT_RAIL } from './shed-measures.ts';

const { z, gauge, over, from, to } = NIGHT_RAIL;
/** The girder above it, from the running side up. */
const GIRDER = { under: 0.27, over: 0.39 } as const;
/** The top of a cross beam that lies over hanging land, and where it ends towards the audience. */
const BEAM = { top: -RAIL.foot + 0.74, end: 3.7 } as const;
/** The right end is held by the front leg of the Great Wheel's stand, which leans by so many degrees and is this far forward. */
const LEG = { x: 37.65, front: 4.5, leans: 17 } as const;
/** From the running side up to the brackets, and how far out they reach. */
const UNDER = over + GIRDER.over, TIP = z + gauge + 0.32;

/** `level` is the height of the strip under the rail. */
export function nightRail(level: number): BufferGeometry[] {
  const middle = (from + to) / 2, foot = level + over;
  return [
    ...[-1, 1].flatMap((side) => {
      const at = z + side * gauge;
      return [
        // Upside down like everything here: the wheels run along the lower edge, which is brass as the day train's rail.
        ink(block(to - from, 0.1, 0.15, { bevel: 0.03 }).translate(middle, foot, at), 'brass', { tone: 0.05 }),
        ink(block(to - from, GIRDER.under - 0.06, 0.07).translate(middle, foot + 0.08, at), 'bottle', { tone: -0.1 }),
        ink(block(to - from + 0.1, GIRDER.over - GIRDER.under, 0.26, { bevel: 0.03 }).translate(middle, foot + GIRDER.under, at), 'bottle', { tone: 0.12 }),
        // Stops for the wheels.
        ...[from, to].map((x) => ink(block(0.16, GIRDER.under + 0.42, 0.26, { bevel: 0.04 }).translate(x, foot - 0.4, at), 'bottle', { tone: 0.15 })),
      ];
    }),
    ...BEAMS.flatMap((x) => bracket().map((piece) => piece.translate(x, level, 0))),
    ...lastBracket().map((piece) => piece.translate(LEG.x, level, 0)),
  ];
}

/** Seen from the side, with the audience to the left. */
const arm = (outline: number[][]) => ink(plate(outline.map(([forward, y]) => [-forward!, y!] as [number, number]), 0.24, { bevel: 0.05 }).rotateY(Math.PI / 2), 'bottle', { tone: 0.1 });

/** Hold the girders. */
const shoes = () => [-1, 1].map((side) => ink(block(0.5, 0.12, 0.4, { bevel: 0.03 }).translate(0, UNDER - 0.06, z + side * gauge), 'bottle', { tone: 0.28 }));

/** Up from the end of the beam, over the line shaft, and out above the rail. It leaves the room of the carriage free. */
function bracket(): BufferGeometry[] {
  return [
    arm([
      [2.62, BEAM.top - 0.04], [BEAM.end, BEAM.top - 0.04],
      ...curve([[BEAM.end + 0.02, BEAM.top + 0.3], [BEAM.end + 0.16, UNDER - 0.16], [4.5, UNDER]], 6),
      [TIP, UNDER], [TIP, UNDER + 0.17],
      ...curve([[z + 0.6, UNDER + 0.24], [4.7, UNDER + 0.42], [3.5, UNDER + 0.4], [2.86, UNDER - 0.1], [2.62, BEAM.top + 0.24]], 5),
    ]),
    ...shoes(),
  ];
}

/** The same without a neck. Its plate slides up the front of the leg together with the frame. */
function lastBracket(): BufferGeometry[] {
  return [
    arm([[LEG.front + 0.05, UNDER - 0.3], ...curve([[LEG.front + 0.12, UNDER - 0.28], [z - gauge - 0.5, UNDER - 0.06], [z - gauge - 0.1, UNDER]], 3), [TIP, UNDER], [TIP, UNDER + 0.17], ...curve([[z + 0.6, UNDER + 0.24], [LEG.front + 0.05, UNDER + 0.42]], 2)]),
    ink(block(0.62, 0.95, 0.12, { bevel: 0.04 }).translate(0, -0.475, 0).rotateZ((-LEG.leans * Math.PI) / 180).translate(0, UNDER + 0.06, LEG.front + 0.05), 'bottle', { tone: 0.25 }),
    ...shoes(),
  ];
}
