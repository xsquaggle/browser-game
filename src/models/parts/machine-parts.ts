/** Pieces that every machine shares, so that the shed reads as the work of one maker. */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { around, block, crease, ink, join, plate, rod, turned } from '../kit.ts';
import { FITTINGS, RAIL } from '../measures.ts';

/** Radius of the peg drum. The pointer of every machine hangs over its rim. */
export const DRUM_RADIUS = 0.82;

/**
 * Holds the peg drum in front of the machine: a boss for its axle on something that
 * stands at RAIL.z, and an arm that brings the pointer over the rim to the top peg.
 */
export function pegDrumMount(): BufferGeometry[] {
  const { x, y, z } = FITTINGS['peg-drum'];
  const over = y + DRUM_RADIUS + 0.1;
  return [
    ink(turned([[0.3, RAIL.z - z], [0.3, -0.06], [0.2, 0], [0, 0]], 20).rotateX(Math.PI / 2).translate(x, y, z), 'bottle'),
    ink(rod([[x, over - 0.34, RAIL.z], [x, over - 0.04, RAIL.z + 0.06], [x, over, RAIL.z + 0.2], [x, over, z + 0.24]], 0.065, { bend: true, sides: 8, steps: 10 }), 'bottle'),
    ink(plate([[-0.17, 0.1], [0.17, 0.1], [0.13, -0.04], [0, -0.28], [-0.13, -0.04]], 0.1, { bevel: 0.025 }).translate(x, over, z + 0.24), 'brass'),
  ];
}

/** A beam across the strip, high enough for all land to pass. The work lamp hangs from it. */
export function lampBeam(): BufferGeometry {
  const { x, y } = FITTINGS['work-lamp'];
  return ink(block(0.3, 0.3, RAIL.z * 2, { bevel: 0.07 }).translate(x, y + 0.36, 0), 'bottle', { tone: 0.12 });
}

/**
 * Holds the work lamp where there is no room for a beam: a bent neck that rises from a point on
 * the frame, passes over the tool and comes down on the lamp.
 */
export function lampNeck(from: readonly [x: number, y: number, z: number]): BufferGeometry {
  const { x, y, z } = FITTINGS['work-lamp'];
  const between = (t: number, height: number) => [from[0] + (x - from[0]) * t, height, from[2] + (z - from[2]) * t] as const;
  return ink(rod([from, between(0.5, 4.48), between(0.9, 4.36), [x, y + 0.6, z], [x, y + 0.36, z]], 0.08, { bend: true, sides: 8, steps: 16 }), 'bottle');
}

/** The foot of a side frame, flat on the rail. */
export function sill(side: 1 | -1): BufferGeometry {
  return ink(block(3.86, 0.44, 0.7, { bevel: 0.08, taper: [0.95, 0.8] }).translate(0, RAIL.foot, side * RAIL.z), 'bottle', { tone: -0.12 });
}

/** A brass cap on the end of an axle, facing the audience or away from it. Closed behind, because machines hang and turn. */
export function axleCap(radius: number, side: 1 | -1): BufferGeometry {
  const profile = [[0, 0], [1, 0], [1, 0.24], [0.84, 0.38], [0.6, 0.38], [0.52, 0.28], [0.4, 0.28], [0.34, 0.52], [0, 0.56]] as const;
  return ink(turned(profile.map(([r, y]) => [r * radius, y * radius] as const), 24).rotateX((side * Math.PI) / 2), 'brass');
}

/** A cast hand wheel lying flat, for screws and brakes. */
export function handWheel(radius: number): BufferGeometry[] {
  const rim = radius * 0.13;
  return [
    ink(turned([[radius - rim * 2, 0], [radius - rim, -rim * 0.7], [radius, 0], [radius - rim, rim * 0.7], [radius - rim * 2, 0]], 24), 'vermilion'),
    ...around(4, () => block(rim * 1.3, rim * 0.9, radius - rim, { bevel: 0.012 }).translate(0, -rim * 0.45, radius / 2)).map((g) => ink(g, 'vermilion')),
    ink(turned([[rim * 1.9, -rim], [rim * 1.9, rim], [rim, rim * 1.7], [0, rim * 1.7]], 14), 'brass'),
  ];
}

/** Hexagon bolt heads round a circle, facing +z. */
export function bolts(count: number, ring: number, size: number, z: number): BufferGeometry {
  return join(
    ...around(count, () => turned([[size, 0], [size * 0.86, size * 0.55], [0, size * 0.55]], 6).rotateX(Math.PI / 2).translate(0, ring, z), 'z').map((g) => ink(g, 'brass')),
  );
}

/**
 * A bent arm that changes thickness along its way, with round ends: crooks, jibs, lamp posts.
 * The points lie in the plane of `flat`, the direction it is measured across. `radius` gives
 * half its thickness in that plane and half its width along `flat`, from 0 at the start to 1.
 */
export function horn(points: readonly (readonly [number, number, number])[], radius: (along: number) => readonly [number, number], options: { sides?: number; steps?: number; flat?: readonly [number, number, number] } = {}): BufferGeometry {
  const { sides = 12, steps = points.length * 5, flat = [0, 0, 1] } = options;
  const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  const across = new Vector3(...flat).normalize();
  const rings: { at: Vector3; up: Vector3; size: readonly [number, number] }[] = [];
  for (let i = 0; i <= steps; i++) {
    const along = i / steps;
    const ahead = path.getTangentAt(along);
    rings.push({ at: path.getPointAt(along), up: new Vector3().crossVectors(across, ahead).normalize(), size: radius(along) });
    // Two more rings and a point round off each end.
    if (i !== 0 && i !== steps) continue;
    const ring = rings.pop()!;
    const caps = [[0, 0.62], [0.72, 0.34], [1, 0]].map(([size, back]) => ({
      ...ring,
      at: ring.at.clone().addScaledVector(ahead, back! * Math.min(...ring.size) * (i === 0 ? -1 : 1)),
      size: [ring.size[0] * size!, ring.size[1] * size!] as const,
    }));
    rings.push(...(i === 0 ? caps : caps.reverse()));
  }
  const spot = ({ at, up, size }: (typeof rings)[number], side: number): Vector3 => {
    const angle = (side / sides) * Math.PI * 2;
    return at.clone().addScaledVector(up, Math.cos(angle) * size[0]).addScaledVector(across, Math.sin(angle) * size[1]);
  };
  const positions: number[] = [];
  const add = (...corners: Vector3[]) => corners.forEach(({ x, y, z }) => positions.push(x, y, z));
  for (let i = 1; i < rings.length; i++) {
    const [from, to] = [rings[i - 1]!, rings[i]!];
    for (let side = 0; side < sides; side++) {
      const [a, b, c, d] = [spot(from, side), spot(from, side + 1), spot(to, side), spot(to, side + 1)];
      if (from.size[0] > 0) add(a, b, c);
      if (to.size[0] > 0) add(b, d, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  return crease(geometry, (55 * Math.PI) / 180);
}
