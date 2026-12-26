/**
 * The shed: an iron hall over a stone cellar, built like a cathedral for one machine.
 *
 * It stays quiet. Everything is `dusk` or `navy`, and depth comes from dark columns in front of
 * pale glass. The audience's side is cut away, as in a doll's house. The one warm light is the
 * window of the Superintendent's cabin. Where things are: parts/shed-measures.ts.
 */
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, rod, turned } from './kit.ts';
import { arc, archway, pathOf, ring, shuffled, sheet, slab, span } from './parts/ironwork.ts';
import { ARCH_STEPS, DOOR, OPENING, SHED } from './parts/shed-measures.ts';
import { SPLICER } from './parts/splicer-measures.ts';
import type { BuildModel, ModelPart } from './types.ts';

const { left, right, back, columns, front, pitch, ground, cellar, spring, ridge } = SHED;
const BAYS = (right - left) / pitch;
const COLUMNS = Array.from({ length: BAYS + 1 }, (_, i) => left + i * pitch);
const MIDDLES = Array.from({ length: BAYS }, (_, i) => left + (i + 0.5) * pitch);

/** The far wall: tall round-topped windows with the moon behind them. */
function windows(): BufferGeometry[] {
  const width = 6.6;
  const foot = 0.6;
  const crown = 21;
  const glass = archway(width, foot, crown);
  const pieces = [ink(sheet([[left, ground], [right, ground], [right, 30], [left, 30]]).translate(0, 0, back), 'dusk', { tone: -0.75 })];
  for (const x of MIDDLES) {
    pieces.push(ink(sheet(glass).translate(x, 0, back + 0.05), 'dusk', { tone: ({ y }) => ((y - foot) / (crown - foot)) * 0.95 - 0.5 }));
    pieces.push(ink(plate(archway(width + 1.3, foot - 0.7, crown + 0.65), 0.5, { bevel: 0, holes: [pathOf([...glass].reverse())] }).translate(x, 0, back + 0.2), 'navy', { tone: 0.1 }));
    for (const dx of [-width / 4, 0, width / 4]) pieces.push(ink(slab(0.16, crown - foot - (dx === 0 ? 0 : 0.45), 0.2).translate(x + dx, foot, back + 0.15), 'navy', { tone: -0.5 }));
    for (let y = foot + 2.55; y < crown - 1.5; y += 2.55) pieces.push(ink(slab(width, 0.16, 0.2).translate(x, y, back + 0.15), 'navy', { tone: -0.5 }));
  }
  return pieces;
}

/** Iron columns with round arches between them, dark against the glass. */
function arcade(): BufferGeometry[] {
  const shaft = [[1.05, 0], [1.05, 0.9], [0.8, 1.15], [0.56, 1.5], [0.5, 9.4], [0.66, 9.5], [0.66, 9.8], [0.48, 9.9], [0.42, 18.6], [0.62, 18.75], [0.7, 19.5], [1.1, 20.2], [1.1, 20.5], [0, 20.5]] as const;
  const top = spring + 5.6;
  const radius = pitch / 2 - 0.55;
  const outline = [[-pitch / 2, spring - 0.4], [-radius, spring - 0.4], ...arc(0, spring, radius, 180, 0, 14), [radius, spring - 0.4], [pitch / 2, spring - 0.4], [pitch / 2, top], [-pitch / 2, top]] as [number, number][];
  // A hole in each corner over the arch, as cast iron has.
  const holes = [-1, 1].map((side) => pathOf(arc(side * (pitch / 2 - 0.95), top - 1.35, 0.72, 360, 0, 14).slice(0, -1)));
  return [
    ...COLUMNS.map((x) => ink(turned(shaft, 8).rotateY(Math.PI / 8).translate(x, ground, columns), 'navy', { tone: 0.12 })),
    ...MIDDLES.map((x) => ink(plate(outline, 0.6, { bevel: 0, holes }).translate(x, 0, columns), 'navy', { tone: 0.02 })),
    ink(span([left, top, columns - 0.5], [right, top + 0.7, columns + 0.6]), 'navy', { tone: 0.35 }),
  ];
}

/** Ribs that sweep up from the columns and stop short of the audience. */
function roof(): BufferGeometry[] {
  const line = curve([[columns, spring + 5.4], [columns + 0.8, spring + 12], [columns + 5.5, ridge.y - 4], [ridge.z, ridge.y]], 5);
  const inner = curve([[columns + 1.1, spring + 5.4], [columns + 1.8, spring + 11.6], [columns + 6.2, ridge.y - 5.2], [ridge.z, ridge.y - 1.5]], 5);
  const pieces = COLUMNS.map((x) =>
    ink(plate([...line, ...[...inner].reverse()], 0.5, { bevel: 0 }).rotateY(-Math.PI / 2).translate(x, 0, 0), 'navy', { tone: 0.1 }),
  );
  // Glass between the ribs in bands, each a little paler than the one below.
  for (let i = 0; i < line.length - 1; i++) {
    const [z0, y0] = line[i]!;
    const [z1, y1] = line[i + 1]!;
    if (i % 3 === 0) pieces.push(ink(span([left, y0 - 0.15, z0 - 0.15], [right, y0 + 0.15, z0 + 0.15]), 'navy', { tone: 0.2 }));
    if (i < 3) continue;
    const band = sheet([[left, 0], [right, 0], [right, 1], [left, 1]]);
    const position = band.getAttribute('position');
    for (let v = 0; v < position.count; v++) {
      const up = position.getY(v);
      position.setXYZ(v, position.getX(v), y0 + (y1 - y0) * up, z0 + (z1 - z0) * up);
    }
    band.computeVertexNormals();
    pieces.push(ink(band, 'dusk', { tone: -0.55 + i * 0.03 }));
  }
  return pieces;
}

/** A gear for a rose window: this is a cathedral for a machine. */
export function rose(radius: number): BufferGeometry[] {
  const teeth = 12;
  return [
    ink(sheet(arc(0, 0, radius, 0, 360, 36).slice(0, -1)), 'dusk', { tone: ({ y }) => 0.12 + (y / radius) * 0.35 }),
    ink(ring(radius + 0.7, radius, 0.6, 36, 0).translate(0, 0, 0.3), 'navy', { tone: 0.15 }),
    ink(ring(radius * 0.36, radius * 0.24, 0.3, 20, 0).translate(0, 0, 0.15), 'navy', { tone: -0.3 }),
    ...Array.from({ length: teeth }, (_, i) => ink(slab(0.34, radius * 0.66, 0.24).translate(0, radius * 0.35, 0.15).rotateZ((i / teeth) * Math.PI * 2), 'navy', { tone: -0.3 })),
    ...Array.from({ length: teeth }, (_, i) => ink(slab(1.5, 0.9, 0.6).translate(0, radius + 0.5, 0.3).rotateZ((i / teeth) * Math.PI * 2), 'navy', { tone: 0.15 })),
  ];
}

/** What of the house is there: from where to where, and the outline of its two ends, seen from the left with z to the right. */
interface Extent {
  floor: { left: number; right: number; back: number; front: number };
  end: readonly (readonly [z: number, y: number])[];
}
/** The hall has no front, and its floor runs on under the audience. */
const ENDLESS: Extent = {
  floor: { left: -90, right: 130, back: -30, front: 80 },
  end: [[back, cellar], [front, cellar], [front, 44], [back, 44]],
};

/** The two ends. The left one has the great doors in it, which are a model of their own, and nothing else. */
function ends(outline: Extent['end']): BufferGeometry[] {
  const { z, width, sill, crown } = DOOR;
  // Drawn as seen from inside. On the left wall z runs to the left, on the right wall to the right.
  const toLeft = (geometry: BufferGeometry) => geometry.rotateY(Math.PI / 2).translate(left, 0, 0);
  const toRight = (geometry: BufferGeometry) => geometry.rotateY(-Math.PI / 2).translate(right, 0, 0);
  /** Around the doors, a little larger or not. Drawn from outside to inside, so z counts backwards. */
  const opening = (grow: number, foot: number) => archway(width + grow * 2, foot, crown + grow, ARCH_STEPS).map(([x, y]) => [x - z, y] as [number, number]);
  const hole = pathOf(opening(0, sill).reverse());
  return [
    ink(toLeft(sheet(outline.map(([x, y]) => [-x, y] as [number, number]).reverse(), [hole])), 'dusk', { tone: -0.35 }),
    ink(toRight(sheet(outline)), 'dusk', { tone: -0.35 }),
    // Rounded frame around the doors.
    ink(toLeft(plate(opening(1.1, ground), 0.9, { bevel: 0.12, holes: [hole] })), 'navy', { tone: 0.2 }),
    ...rose(7.5).map((g) => toRight(g.translate(2, 14, 0.05))),
    // Piers against both walls, one for each step into the depth.
    ...[-18, -8, 14, 24].flatMap((z) => [left + 0.5, right - 0.5].map((x) => ink(slab(1.1, 60, 1.6).translate(x, cellar, z + (z < 0 ? -1.5 : 0)), 'navy', { tone: 0.1 }))),
  ];
}

/** The splicer waits in here. */
const TUNNEL = { half: 5.6, crown: -6.2, end: -31 } as const;

/** The ground, and the cut through it that the audience looks at. */
function stonework(): BufferGeometry[] {
  const top = 0.7;
  const random = shuffled(7);
  const pieces = [
    // Ground behind the opening and on both sides of it.
    ink(span([left, ground - top, back], [right, ground, OPENING.back]), 'dusk', { tone: -0.3 }),
    ink(span([left, ground - top, OPENING.back], [OPENING.left, ground, OPENING.front + 0.4]), 'dusk', { tone: -0.3 }),
    ink(span([OPENING.right, ground - top, OPENING.back], [right, ground, OPENING.front + 0.4]), 'dusk', { tone: -0.3 }),
    // The cut faces towards the audience, and the sides of the opening.
    ink(sheet([[left, cellar], [OPENING.left, cellar], [OPENING.left, ground - top], [left, ground - top]]).translate(0, 0, OPENING.front), 'dusk', { tone: -0.55 }),
    ink(sheet([[OPENING.right, cellar], [right, cellar], [right, ground - top], [OPENING.right, ground - top]]).translate(0, 0, OPENING.front), 'dusk', { tone: -0.55 }),
    ink(sheet([[-OPENING.front, cellar], [-OPENING.back, cellar], [-OPENING.back, ground - top], [-OPENING.front, ground - top]], [pathOf(tunnel(0).reverse())]).rotateY(Math.PI / 2).translate(OPENING.left, 0, 0), 'navy', { tone: 0.3 }),
    ink(sheet([[OPENING.back, cellar], [OPENING.front, cellar], [OPENING.front, ground - top], [OPENING.back, ground - top]]).rotateY(-Math.PI / 2).translate(OPENING.right, 0, 0), 'navy', { tone: 0.3 }),
  ];
  // Piers and a course of stone along both sides of the opening.
  for (const [x, side] of [[OPENING.left, 1], [OPENING.right, -1]] as const) {
    // The splicer's tunnel is where two of them would be on the left.
    const mouth = x === OPENING.left ? TUNNEL.half + 0.7 : 0;
    for (const z of mouth ? [-12.6, -7.4, 7.2] : [-12.6, -5.8, 0.9, 7.2]) pieces.push(ink(span([x, cellar, z - 0.8], [x + side * 0.7, ground - top, z + 0.8]), 'dusk', { tone: -0.52 }));
    for (const [z0, z1] of mouth ? [[OPENING.back, -mouth], [mouth, OPENING.front - 0.1]] : [[OPENING.back, OPENING.front - 0.1]]) {
      pieces.push(ink(span([x, -8.4, z0!], [x + side * 0.45, -7.8, z1!]), 'dusk', { tone: 0 }));
    }
  }
  // Blind arches in the cut faces.
  for (const x of [-33.5, -23.5, 63, 73]) {
    pieces.push(
      ink(plate(archway(7.4, cellar + 0.01, -8), 0.5, { bevel: 0, holes: [pathOf(archway(6.2, cellar, -8.6).reverse())] }).translate(x, 0, OPENING.front + 0.2), 'dusk', { tone: -0.2 }),
      ink(sheet(archway(6.2, cellar, -8.6)).translate(x, 0, OPENING.front + 0.02), 'navy', { tone: -0.4 }),
    );
  }
  // A few courses of brick show here and there, never a whole wall of them.
  const courses = (x0: number, x1: number, y0: number, y1: number, count: number, place: (g: BufferGeometry) => BufferGeometry) => {
    for (let i = 0; i < count; i++) {
      const x = x0 + random() * (x1 - x0);
      const y = y0 + Math.floor(random() * ((y1 - y0) / 0.62)) * 0.62;
      for (let k = 0; k < 2 + Math.floor(random() * 3); k++) {
        const w = 0.9 + random() * 0.35;
        pieces.push(ink(place(sheet([[0, 0], [w, 0], [w, 0.4], [0, 0.4]]).translate(x + k * 1.45 + (k % 2) * 0.3, y + (k % 2) * 0.62, 0)), 'dusk', { tone: 0.04 }));
      }
    }
  };
  courses(-39, -21, -25, -6, 14, (g) => g.translate(0, 0, OPENING.front + 0.05));
  courses(58, 76, -25, -6, 14, (g) => g.translate(0, 0, OPENING.front + 0.05));
  return pieces;
}

/** The mouth of the splicer's tunnel, as wide and high as the splicer needs. */
const tunnel = (grow: number): [number, number][] => archway((TUNNEL.half + grow) * 2, cellar + (grow ? 0.01 : 0), TUNNEL.crown + grow, 16);

/** The tunnel in the left side, with the rails that come out of it, and the hatch through which the roll's lift goes. */
function works(): BufferGeometry[] {
  const length = OPENING.left - TUNNEL.end;
  const turnedLeft = (g: BufferGeometry) => g.rotateY(Math.PI / 2);
  const pieces = [
    ink(turnedLeft(plate(tunnel(0.7), 0.5, { bevel: 0, holes: [pathOf(tunnel(0).map(([z, y]) => [z, Math.max(y, cellar + 0.01)] as [number, number]).reverse())] })).translate(OPENING.left + 0.2, 0, 0), 'dusk', { tone: -0.2 }),
    turnedLeft(soffit(tunnel(0), length, -0.55)).translate(OPENING.left, 0, 0),
    ink(turnedLeft(sheet(tunnel(0))).translate(TUNNEL.end, 0, 0), 'navy', { tone: -0.9 }),
  ];
  for (const z of [-SPLICER.gauge, SPLICER.gauge]) pieces.push(ink(span([TUNNEL.end, cellar, z - 0.09], [SPLICER.axles[1] + 1.8, cellar + 0.12, z + 0.09]), 'bottle', { tone: 0.3 }));
  const [x0, x1, half] = [-7.75, 0.45, 4.4];
  pieces.push(ink(sheet([[x0, -half], [x1, -half], [x1, half], [x0, half]]).rotateX(-Math.PI / 2).translate(0, cellar + 0.04, 0), 'navy', { tone: -0.95 }));
  for (const z of [-half, half]) pieces.push(ink(span([x0, cellar, z - 0.16], [x1, cellar + 0.12, z + 0.16]), 'dusk', { tone: 0.1 }));
  for (const x of [x0, x1]) pieces.push(ink(span([x - 0.16, cellar, -half - 0.16], [x + 0.16, cellar + 0.12, half + 0.16]), 'dusk', { tone: 0.1 }));
  return pieces;
}

/** The inside of an arch, from its face at z = 0 back into the dark. */
function soffit(outline: readonly [number, number][], depth: number, tone = 0.06): BufferGeometry {
  return join(
    ...outline.slice(1).map(([x1, y1], i) => {
      const [x0, y0] = outline[i]!;
      const length = Math.hypot(x1 - x0, y1 - y0);
      // A strip of wall, turned to face the middle of the opening.
      const strip = sheet([[0, 0], [length, 0], [length, depth], [0, depth]]).rotateX(-Math.PI / 2);
      return ink(strip.rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate(x0, y0, 0), 'navy', { tone });
    }),
  );
}

/** Below the ground: thick piers and low arches, and no light from outside. */
function vaults(): BufferGeometry[] {
  const z = OPENING.back;
  const deep = -24;
  const crown = -7.6;
  const half = 3.7;
  const rise = 3.4;
  // The low arch is part of a wide circle.
  const radius = (half * half + rise * rise) / (2 * rise);
  const reach = (Math.asin(half / radius) * 180) / Math.PI;
  const low = [[half, cellar], ...arc(0, crown - radius, radius, 90 - reach, 90 + reach, 12), [-half, cellar]] as [number, number][];
  const pieces = [ink(sheet([[left, cellar], [right, cellar], [right, ground], [left, ground]]).translate(0, 0, deep), 'navy', { tone: -0.35 })];
  for (const x of MIDDLES.filter((x) => x > OPENING.left - pitch / 2 && x < OPENING.right + pitch / 2)) {
    const face = sheet([[-pitch / 2, cellar], [pitch / 2, cellar], [pitch / 2, ground - 0.65], [-pitch / 2, ground - 0.65]], [pathOf([...low].reverse())]);
    pieces.push(ink(face.translate(x, 0, z), 'navy', { tone: 0.05 }));
    // The band around the arch catches a little light, and its underside runs back into the dark.
    const band = plate([[half + 0.7, cellar], ...arc(0, crown - radius, radius + 0.75, 90 - reach - 3, 90 + reach + 3, 12), [-half - 0.7, cellar]] as [number, number][], 0.5, { bevel: 0, holes: [pathOf([...low].reverse().map(([a, b]) => [a, b === cellar ? b + 0.01 : b] as [number, number]))] });
    pieces.push(ink(band.translate(x, 0, z + 0.25), 'dusk', { tone: -0.55 }));
    pieces.push(ink(soffit(low, z - deep).translate(x, 0, z), 'navy', { tone: 0.06 }));
  }
  return pieces;
}

/** The floor of the cellar. Here and there a flagstone has worn smooth. */
function floor(to: Extent['floor']): BufferGeometry[] {
  const pieces = [ink(sheet([[to.left, -to.front], [to.right, -to.front], [to.right, -to.back], [to.left, -to.back]]).rotateX(-Math.PI / 2).translate(0, cellar, 0), 'navy', { tone: -0.55 })];
  const random = shuffled(19);
  const flag = { x: 3.2, z: 2.1 };
  for (let i = 0; i < 46; i++) {
    const row = Math.floor(random() * 11);
    const x = left + Math.floor((random() * (right - left)) / flag.x) * flag.x + (row % 2) * 1.6;
    const worn = sheet([[0, 0], [flag.x - 0.14, 0], [flag.x - 0.14, flag.z - 0.14], [0, flag.z - 0.14]]).rotateX(-Math.PI / 2);
    pieces.push(ink(worn.translate(x, cellar + 0.03, OPENING.front + 1 + row * flag.z), 'dusk', { tone: -0.55 }));
  }
  return pieces;
}

/** Someone works here: a cabin on legs in the corner, with the light on. It stays below the case of the shears. */
function cabin(): BufferGeometry[] {
  const floor = -0.9;
  const high = floor - ground;
  const at = (g: BufferGeometry) => g.translate(-20.5, floor, columns + 3.2);
  const pieces = [
    at(ink(block(5.2, 3, 3.4, { bevel: 0.08 }), 'dusk', { tone: 0.02 })),
    at(ink(plate([[-3.1, 0], [3.1, 0], [2.7, 0.5], [0, 1.5], [-2.7, 0.5]], 4.2, { bevel: 0.08 }).translate(0, 2.95, 0), 'navy', { tone: 0.2 })),
    at(ink(block(5.8, 0.26, 4.2, { bevel: 0.05 }).translate(0, -0.26, 0), 'navy', { tone: 0.3 })),
    at(ink(sheet([[-2.1, 0.95], [0.75, 0.95], [0.75, 2.35], [-2.1, 2.35]]).translate(0, 0, 1.72), 'litPane')),
    at(ink(sheet([[1.25, 0.05], [2.2, 0.05], [2.2, 2.3], [1.25, 2.3]]).translate(0, 0, 1.72), 'navy', { tone: 0.2 })),
    at(ink(slab(0.1, 1.4, 0.1).translate(-1.15, 0.95, 1.75), 'navy')),
    at(ink(slab(0.1, 1.4, 0.1).translate(-0.2, 0.95, 1.75), 'navy')),
    at(ink(slab(2.95, 0.1, 0.1).translate(-0.68, 1.75, 1.75), 'navy')),
    at(ink(turned([[0.26, 0], [0.26, 1.9], [0.4, 1.95], [0.4, 2.2], [0, 2.3]], 10).translate(-1.7, 3.5, -0.6), 'navy', { tone: 0.3 })),
  ];
  for (const x of [-2.4, 2.4]) for (const z of [-1.4, 1.4]) pieces.push(at(ink(slab(0.24, high - 0.2, 0.24).translate(x, -high, z), 'navy', { tone: 0.2 })));
  for (const z of [-1.4, 1.4]) pieces.push(at(ink(rod([[-2.4, 0.3 - high, z], [2.4, -0.4, z]], 0.07, { sides: 4 }), 'navy', { tone: 0.2 })), at(ink(rod([[2.4, 0.3 - high, z], [-2.4, -0.4, z]], 0.07, { sides: 4 }), 'navy', { tone: 0.2 })));
  // Stairs down to the yard.
  const steps = 6;
  const run = high * 0.94;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    pieces.push(at(ink(slab(0.44, 0.1, 1).translate(2.95 + t * run, -0.35 - t * (high - 0.3), 1.3), 'navy', { tone: 0.35 })));
  }
  for (const z of [0.8, 1.8]) {
    pieces.push(at(ink(rod([[2.6, -0.3, z], [2.6 + run, -high, z]], 0.09, { sides: 4 }), 'navy', { tone: 0.3 })));
    pieces.push(at(ink(rod([[-2.8, 0.95, z], [2.6, 0.95, z], [2.6 + run, 1.25 - high, z]], 0.05, { sides: 4 }), 'navy', { tone: 0.5 })));
  }
  return pieces;
}

export const shed = ({ floor: ground, end }: Extent): ModelPart[] => [
  { name: 'hall', material: 'hall', castsShadow: false, geometry: join(...windows(), ...arcade(), ...roof(), ...ends(end)) },
  { name: 'cellar', material: 'hall', castsShadow: false, geometry: join(...stonework(), ...works(), ...vaults(), ...floor(ground)) },
  { name: 'cabin', material: 'hall', castsShadow: false, geometry: join(...cabin()) },
];

const build: BuildModel = () => ({ class: 'fixture', parts: shed(ENDLESS) });

export default build;
