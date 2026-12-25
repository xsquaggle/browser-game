/**
 * The closed body of a carriage, from outside. The floor is y = 0, the land lies towards -z.
 *
 * What the silhouette says: a long red box with a cream loaf for a roof, which hangs over a small
 * open platform at each end.
 */
import { Path, Shape, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, rod, turned } from '../kit.ts';
import { loft } from './loft.ts';
import { CARRIAGE_SIZE, moulding, windowPath, windowPlaces, windowShape } from './train-parts.ts';

const { length, body, width, eaves, roof, window: pane } = CARRIAGE_SIZE;
const HALF = width / 2;
/** The wall is flat down to here, and then curves in towards the frame. */
const WAIST = 0.8;
const DOOR = { width: 0.86, height: 1.98 } as const;
/** Below the waist the sides curve in a little, down to under the floor. The end walls follow them. */
const SKIRT = curve([[HALF, WAIST + 0.02], [HALF, 0.5], [HALF - 0.015, 0.2], [HALF - 0.05, -0.1]], 3);

/** Half of the roof's outline across the carriage, from the eaves up to the ridge. */
function arch(half: number, rise: number, steps: number): [z: number, y: number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * (Math.PI / 2);
    return [Math.cos(angle) ** 0.82 * half, Math.sin(angle) ** 0.9 * rise];
  });
}

/** One thick cream shell. It dips at both ends, like the crust of a loaf. */
function roofShell(): BufferGeometry {
  const half = HALF + 0.17;
  const low = eaves - 0.06;
  const rise = roof - low;
  const reach = length / 2 - 0.02;
  const stations = [-1, -0.985, -0.955, -0.91, -0.86, 0.86, 0.91, 0.955, 0.985, 1];
  const outlines = stations.map((at) => {
    const past = Math.max(0, (Math.abs(at) - 0.86) / 0.14);
    const height = rise * (1 - 0.42 * past ** 2.4);
    const across = half * (1 - 0.05 * past ** 3);
    const over = arch(across, height, 9);
    const under = arch(across - 0.09, height - 0.09, 5).map(([z, y]) => [z, y] as [number, number]);
    const ring = [...over, ...[...over].reverse().slice(1).map(([z, y]) => [-z, y] as [number, number]), ...under.map(([z, y]) => [-z, y] as [number, number]), ...[...under].reverse().slice(1)];
    return ring.map(([z, y]) => [at * reach, low + y, z] as const);
  });
  // The ends are open rings, so they are closed by the thickness of the crust alone.
  const skin = loft(outlines, { caps: false, flip: true });
  const edge = (at: number) => {
    const outline = outlines[at]!;
    const top = 19;
    const outer = outline.slice(0, top);
    const under = outline.slice(top).reverse();
    const inner = outer.map((_, i) => under[Math.round((i / (top - 1)) * (under.length - 1))]!);
    return loft([outer, inner], { closed: false, flip: at !== 0 });
  };
  return join(ink(skin, 'paper'), ink(edge(0), 'paper'), ink(edge(outlines.length - 1), 'paper'));
}

function side(facing: 1 | -1): BufferGeometry[] {
  const z = facing * (HALF - 0.045);
  const out = (amount: number) => facing * (HALF + amount);
  const holes = () => windowPlaces.map((x) => windowPath(x, pane.height, pane.width, pane.tall));
  const wall: [number, number][] = [[-body / 2, WAIST], [body / 2, WAIST], [body / 2, eaves], [-body / 2, eaves]];
  const under = SKIRT.map(([at, y]) => [at - 0.08, y] as [number, number]).reverse();
  return [
    ink(plate(wall, 0.09, { bevel: 0.01, steps: 5, holes: holes() }).translate(0, 0, z), 'vermilion'),
    // Drawn as seen from its end, then turned to run along the carriage.
    ink(plate([...SKIRT, ...under].reverse(), body, { bevel: 0 }).rotateY(facing > 0 ? -Math.PI / 2 : Math.PI / 2), 'vermilion', { tone: ({ y }) => Math.min(0, y - 0.5) * 0.35 }),
    ink(moulding(body + 0.05, 0.11, 0.05).translate(0, WAIST - 0.03, out(0.015)), 'paper'),
    ink(moulding(body + 0.03, 0.045, 0.045).translate(0, WAIST - 0.15, out(0.01)), 'brass'),
    ink(moulding(body + 0.03, 0.06, 0.05).translate(0, eaves - 0.17, out(0.01)), 'brass'),
    ...windowPlaces.map((x) => ink(
      plate(windowShape(x, pane.height, pane.width + 0.2, pane.tall + 0.2, 0.38), 0.07, { bevel: 0.022, steps: 5, holes: [windowPath(x, pane.height, pane.width - 0.02, pane.tall - 0.02, 0.29)] }).translate(0, 0, out(0.025)),
      'brass',
    )),
  ];
}

/** The end wall with its door, and the platform in front of it. */
function end(facing: 1 | -1): BufferGeometry[] {
  const crown = arch(HALF - 0.02, roof - eaves - 0.1, 7);
  // Up one side of the doorway, round its arch and down the other. It is open at the threshold.
  const doorway = (grow: number): Vector2[] => {
    const [w, h] = [DOOR.width / 2 + grow, DOOR.height + grow];
    return [new Vector2(-w, 0), ...new Path().absarc(0, h - w, w, Math.PI, 0, true).getPoints(8), new Vector2(w, 0)];
  };
  const low = SKIRT.filter(([, y]) => y > 0.02).reverse().map(([z, y]) => new Vector2(z - 0.02, y));
  const right = [new Vector2(low[0]!.x, 0), ...low, ...crown.map(([z, y]) => new Vector2(z, y + eaves))];
  const left = right.map(({ x, y }) => new Vector2(-x, y)).reverse().slice(1);
  const wall = new Shape([...right, ...left, ...doorway(0)]);
  const at = (piece: BufferGeometry, x: number) => piece.rotateY((facing * Math.PI) / 2).translate(facing * x, 0, 0);
  const deck = body / 2 + 0.26;
  const rail = deck + 0.2;
  const railing = (z: 1 | -1) => [
    ink(rod([[facing * (body / 2 + 0.02), 0.96, z * 1.18], [facing * (rail - 0.08), 0.96, z * 1.18], [facing * rail, 0.96, z * 1.08], [facing * rail, 0.96, z * 0.5]], 0.045, { bend: true, sides: 6, steps: 9 }), 'brass'),
    ...[[rail, 0.5], [rail, 1.08]].map(([x, across]) => ink(rod([[facing * x!, 0, z * across!], [facing * x!, 0.96, z * across!]], 0.05, { sides: 7 }), 'brass')),
  ];
  return [
    ink(at(plate(wall, 0.12, { bevel: 0.03 }), body / 2 - 0.04), 'vermilion'),
    ink(at(plate(new Shape([...doorway(-0.01), ...doorway(0.08).reverse()]), 0.05, { bevel: 0.015 }), body / 2 + 0.035), 'brass'),
    ink(at(plate(new Shape(doorway(0.01)), 0.04, { bevel: 0, steps: 8, holes: [windowPath(0, 1.42, 0.5, 0.62, 0.25)] }), body / 2 - 0.06), 'timber'),
    ink(at(plate(windowShape(0, 1.42, 0.52, 0.64, 0.26), 0.02, { bevel: 0 }), body / 2 - 0.07), 'pane'),
    ink(at(plate(windowShape(0, 1.42, 0.6, 0.72, 0.3), 0.05, { bevel: 0.015, holes: [windowPath(0, 1.42, 0.48, 0.6, 0.24)] }), body / 2 - 0.035), 'brass'),
    ink(turned([[0.05, 0], [0.05, 0.03], [0.03, 0.05], [0, 0.055]], 12).rotateZ((-facing * Math.PI) / 2).translate(facing * (body / 2 - 0.04), 0.98, 0.32), 'brass'),
    // The platform: a red tray with a cream edge, and two steps down on each side.
    ink(block(0.52, 0.14, 2.56, { bevel: 0.035 }).translate(facing * deck, -0.14, 0), 'vermilion'),
    ink(block(0.05, 0.05, 2.6, { bevel: 0.015 }).translate(facing * (deck + 0.25), -0.05, 0), 'paper'),
    ...railing(1),
    ...railing(-1),
  ];
}

export function carriageBody(): BufferGeometry {
  const vent = turned([[0.19, -0.06], [0.15, 0.1], [0.27, 0.15], ...curve([[0.27, 0.19], [0.2, 0.27], [0, 0.3]], 2)], 14);
  return join(
    ...side(1),
    ...side(-1),
    ...end(1),
    ...end(-1),
    roofShell(),
    ...[-4.4, 0, 4.4].map((x) => ink(vent.clone().translate(x, roof - 0.02, 0), 'brass')),
  );
}
