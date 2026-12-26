/**
 * People are a hat, an egg and a coat. No eyes and no mouth: what they feel is in how they sit.
 *
 * They face +x and sit on y = 0. Seen from behind most of the time, so hat and hair make the
 * character. Arms rest inside the coat, and come out only for a gesture.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { crease, curve, ink, join, plate, turned } from '../kit.ts';
import type { FixtureModel } from '../types.ts';
import { hats } from './hats.ts';
import type { Hat, HatInks } from './hats.ts';
import { loft, oval } from './loft.ts';

export type Skin = 'fair' | 'tan' | 'umber';
export type Hair = 'cropped' | 'bob' | 'chignon' | 'fringe' | 'plaits' | 'curls' | 'beard' | 'hidden';
export type Collar = 'turned-up' | 'sailor' | 'scarf' | 'shawl' | 'cape' | 'round';

export interface Person {
  hat: Hat;
  hatInks: HatInks;
  hair: Hair;
  hairInk: InkName;
  skin: Skin;
  coat: InkName;
  collar: Collar;
  trim: InkName;
  /** Compared with a grown-up. A child kneels on the bench, to see over the ledge. */
  size?: number;
  /** Broader or narrower than most. */
  girth?: number;
}

const ALL_SMOOTH = Math.PI;
const ball = (radius: number, across = 14, down = 10) => crease(new SphereGeometry(radius, across, down), ALL_SMOOTH);

/** Where the parts turn, before `size`. The hat turns at the crown of the head. */
export const NECK = 0.63;
export const SHOULDER = { x: 0, y: 0.47, z: 0.24 } as const;
/** Middle and half axes of the egg that is the head, from the neck up. */
export const HEAD = { x: 0.015, y: 0.235, radius: { x: 0.158, y: 0.19, z: 0.146 } } as const;
export const CROWN = { x: 0.0, y: 0.31 } as const;

/** A bell that narrows to sloping shoulders. */
export function coat({ coat: name, girth = 1 }: Person): BufferGeometry {
  const profile = curve([[0.33, -0.16], [0.375, 0], [0.35, 0.2], [0.3, 0.38], [0.2, 0.54], [0.1, 0.62]], 3);
  const rows = profile.map(([radius, y]) => {
    // The back is rounder than the front, and the shoulders are broader than the back.
    const shoulders = 1 + Math.max(0, 1 - Math.abs(y - 0.42) / 0.3) * 0.16;
    return oval(y, radius * 0.76 * girth, radius * 1.1 * shoulders * girth, 26, [-0.015, 0], 2.25);
  });
  return ink(loft(rows, { fold: 70 }), name, { tone: ({ y }) => (y - 0.3) * 0.35 });
}

export function collar({ collar: kind, trim, coat: name, girth = 1 }: Person): BufferGeometry[] {
  switch (kind) {
    case 'turned-up':
      return [ink(turned([[0.115, 0.6], [0.2, 0.555], [0.215, 0.565], [0.15, 0.7], [0.13, 0.705], [0.11, 0.62]], 24, Math.PI * 1.7).rotateY(-Math.PI / 2).scale(1, 1, 1.08), trim)];
    case 'round':
      return [ink(turned(curve([[0.24, 0.485], [0.215, 0.55], [0.14, 0.61], [0.1, 0.625]], 3), 24).scale(0.86, 1, 1.12), trim)];
    case 'scarf':
      return [
        ink(turned(curve([[0.12, 0.55], [0.2, 0.57], [0.205, 0.63], [0.17, 0.69], [0.1, 0.69]], 3), 24), trim),
        // One end hangs down the back.
        ink(plate([[-0.075, -0.34], [0.075, -0.34], [0.06, 0], [-0.06, 0]], 0.05, { bevel: 0.015 }).rotateY(-Math.PI / 2).rotateZ(-0.36).translate(-0.2, 0.61, 0.07), trim),
      ];
    case 'shawl': {
      const rows = [[0.3, 0.315], [0.36, 0.33], [0.46, 0.285], [0.55, 0.2], [0.625, 0.12]] as const;
      const cloth = rows.map(([y, radius], row) => oval(y, radius * 0.84 * girth, radius * 1.24 * girth, 26, [-0.02, 0], 2.2).map(([x, h, z]) => [x, row < 2 ? h - Math.max(0, -x) * 0.55 : h, z] as const));
      return [ink(loft(cloth, { fold: 70 }), trim)];
    }
    case 'cape':
      return [
        ink(turned(curve([[0.33, 0.32], [0.335, 0.37], [0.27, 0.49], [0.16, 0.6], [0.1, 0.63]], 3), 26).scale(0.86 * girth, 1, 1.18 * girth), name, { tone: 0.12 }),
        ink(turned([[0.11, 0.6], [0.17, 0.585], [0.16, 0.66], [0.11, 0.67]], 22), trim),
      ];
    case 'sailor': {
      // A square flap down the back with a stripe inside its edge.
      const rows = [[0.31, 0.29, 0.235], [0.4, 0.27, 0.23], [0.5, 0.235, 0.215], [0.57, 0.185, 0.17], [0.63, 0.115, 0.11]] as const;
      const back = (row: number, z: number, out: number) => {
        const [, reach, half] = rows[row]!;
        return -reach - 0.05 * (1 - (z / half) ** 2) - out;
      };
      const across = [-1, -0.6, 0, 0.6, 1];
      const flap = loft(rows.map(([y, reach, half], row) => [
        [-reach + 0.09, y, half] as const, [-reach + 0.09, y, -half] as const,
        ...across.map((share) => [back(row, share * half, 0), y, share * half] as const),
      ]), { fold: 50 });
      const stripe = (row: number, from: number, to: number, at = 0) => {
        const [y, , half] = rows[row]!;
        return [[back(row, from * half, 0.008), y + at, from * half], [back(row, to * half, 0.008), y + at, to * half]] as const;
      };
      const [outer, inner] = [0.86, 0.72];
      return [
        ink(flap, trim),
        ...[-1, 1].map((side) => {
          const [from, to] = side > 0 ? [inner, outer] : [-outer, -inner];
          return ink(loft([stripe(0, from, to, 0.03), stripe(1, from, to), stripe(2, from, to), stripe(3, from, to)], { closed: false }), name);
        }),
        ink(loft([0.03, 0.06].map((at) => [-outer, -0.45, 0, 0.45, outer].map((share) => stripe(0, share, share, at)[0])), { closed: false }), name),
        ink(turned([[0.105, 0.59], [0.17, 0.565], [0.16, 0.625], [0.11, 0.655]], 18), trim),
        // The bow in front.
        ink(ball(0.045, 8, 6).translate(0.23, 0.47, 0), name),
        ...[-1, 1].map((side) => ink(plate([[0, 0], [0.13, -0.05], [0.13, 0.07]], 0.03, { bevel: 0.008 }).rotateY((-side * Math.PI) / 2).translate(0.23, 0.47, 0), name)),
      ];
    }
  }
}

/** Hair lies on the back of the head as a shell with a rounded edge. `reach` is how far down it comes, `tilt` how far back it lies. */
function cap(grow: number, reach: number, tilt: number): BufferGeometry {
  const steps = 7;
  const profile = Array.from({ length: steps }, (_, i) => {
    const angle = reach * (1 - i / steps);
    return [Math.sin(angle), Math.cos(angle)] as const;
  });
  const edge = [[Math.sin(reach) * 0.86, Math.cos(reach) - 0.04], [Math.sin(reach) * 0.96, Math.cos(reach) - 0.035]] as const;
  return turned([...edge, ...profile, [0, 1]], 18)
    .scale(HEAD.radius.x + grow, HEAD.radius.y + grow, HEAD.radius.z + grow).rotateZ(tilt).translate(HEAD.x, HEAD.y, 0);
}

function hairOf({ hair, hairInk: name, coat: ribbon }: Person): BufferGeometry[] {
  switch (hair) {
    case 'hidden':
      return [];
    case 'cropped':
      return [ink(cap(0.012, 1.62, 0.62), name)];
    case 'fringe':
      // Bald on top, which only shows when the hat goes up.
      return [ink(turned(curve([[0.13, -0.07], [0.167, 0], [0.172, 0.06], [0.155, 0.085]], 3), 20, Math.PI * 1.25).rotateY(-Math.PI / 2 + Math.PI).scale(1, 1, 0.93).translate(HEAD.x, HEAD.y - 0.03, 0), name)];
    case 'bob': {
      const rows = [[0.075, 0.15, 0.185], [0.11, 0.175, 0.2], [0.24, 0.17, 0.185], [0.36, 0.14, 0.145], [0.43, 0.06, 0.06]] as const;
      return [ink(loft(rows.map(([y, x, z]) => oval(y, x, z, 20, [-0.035, 0], 2.3)), { fold: 60 }), name)];
    }
    case 'chignon':
      return [
        ink(cap(0.012, 1.66, 0.6), name),
        ink(ball(1, 14, 10).scale(0.085, 0.1, 0.12).translate(-0.16, 0.13, 0), name),
      ];
    case 'plaits':
      return [
        ink(cap(0.012, 1.64, 0.6), name),
        ...[-1, 1].flatMap((side) => [
          ...[0, 1, 2].map((bead) => ink(ball(0.056 - bead * 0.004, 7, 5).scale(1, 1.15, 1).translate(-0.09 - bead * 0.045, 0.07 - bead * 0.075, side * (0.15 + bead * 0.045)), name)),
          ink(ball(0.036, 7, 5).translate(-0.215, -0.13, side * 0.27), ribbon),
        ]),
      ];
    case 'curls':
      return [
        ink(cap(0.015, 1.6, 0.6), name),
        ...Array.from({ length: 7 }, (_, i) => {
          const angle = Math.PI + ((i - 3) / 3) * 1.45;
          return ink(ball(0.066, 8, 6).translate(HEAD.x + Math.cos(angle) * 0.13, 0.135 + (i % 2) * 0.035, Math.sin(angle) * 0.135), name);
        }),
      ];
    case 'beard': {
      const rows = [[-0.09, 0.05, 0.06], [-0.03, 0.1, 0.125], [0.07, 0.135, 0.162], [0.17, 0.12, 0.16], [0.21, 0.09, 0.145]] as const;
      return [ink(loft(rows.map(([y, x, z]) => oval(y, x, z, 20, [0.062 - Math.max(0, y - 0.07) * 0.3, 0], 2)), { fold: 80 }), name)];
    }
  }
}

export function head(person: Person): BufferGeometry {
  const { skin } = person;
  const { x, y, radius } = HEAD;
  return join(
    ink(turned([[0.085, -0.06], [0.068, 0.02], [0.068, 0.14]], 14), skin, { tone: -0.35 }),
    ink(ball(1, 18, 12).scale(radius.x, radius.y, radius.z).translate(x, y, 0), skin),
    // The nose is a wedge, sharp enough to say which way they look.
    ink(plate([[0, -0.055], [0.092, -0.035], [0, 0.085]], 0.056, { bevel: 0.014 }).translate(x + radius.x - 0.018, y - 0.03, 0), skin, { tone: 0.15 }),
    ...(person.hair === 'hidden' ? [] : [-1, 1]).map((side) => ink(ball(1, 8, 6).scale(0.036, 0.055, 0.026).translate(x - 0.025, y - 0.03, side * (radius.z + 0.004)), skin)),
    ...hairOf(person),
  );
}

/** A sleeve with a mitten, hanging straight down from the shoulder. Hidden in the coat until it is raised. */
export function arm({ coat: name, trim, skin }: Person): BufferGeometry {
  const rows = [[0.03, 0.05], [0, 0.074], [-0.12, 0.076], [-0.27, 0.07], [-0.33, 0.082]] as const;
  return join(
    ink(loft([...rows].reverse().map(([y, radius]) => oval(y, radius, radius * 0.92, 9)), { fold: 70 }), name, { tone: 0.12 }),
    ink(turned([[0.084, -0.335], [0.09, -0.3], [0.078, -0.285]], 9), trim === name ? 'paper' : trim),
    ink(ball(1, 9, 6).scale(0.058, 0.074, 0.05).translate(0, -0.385, 0), skin),
    ink(ball(1, 5, 4).scale(0.025, 0.045, 0.025).rotateZ(-0.6).translate(0.05, -0.36, 0), skin),
  );
}

/** Where a handkerchief folds, from the corner that it is held by. */
const FOLD = 0.13;

/**
 * A handkerchief held by one corner, for coughing into and for waving, in two halves so that it can bend. It hangs
 * down from a hand that is raised.
 */
function handkerchief(): readonly [BufferGeometry, BufferGeometry] {
  const half = (outline: [number, number][], tone: number) => ink(plate(outline, 0.034, { bevel: 0.012 }).rotateY(Math.PI / 2), 'signal', { tone });
  return [
    half([[-0.02, -0.03], [0.02, -0.03], [0.045, 0.035], [0.085, 0.085], [0.1, FOLD], [0.095, FOLD + 0.012], [-0.085, FOLD + 0.012], [-0.09, FOLD], [-0.07, 0.08], [-0.035, 0.03]], 0.5).translate(-0.09, 0, 0),
    // The other three corners stream behind the one that is held.
    half([[-0.09, -0.012], [0.1, -0.012], [0.12, 0.06], [0.14, 0.165], [0.085, 0.13], [0.045, 0.15], [0.01, 0.235], [-0.03, 0.14], [-0.065, 0.115], [-0.125, 0.14], [-0.108, 0.05]], 0.3),
  ];
}

/** Builds a person as a model of seven parts. */
export function passenger(person: Person): FixtureModel {
  const { size = 1, girth = 1 } = person;
  const at = (x: number, y: number, z: number) => new Vector3(x, y, z).multiplyScalar(size);
  const sized = (geometry: BufferGeometry) => geometry.scale(size, size, size);
  const part = { material: 'solid', castsShadow: false } as const;
  const [near, far] = handkerchief();
  return {
    class: 'fixture',
    parts: [
      { ...part, name: 'body', geometry: sized(join(coat(person), ...collar(person))) },
      { ...part, name: 'head', parent: 'body', position: at(0, NECK, 0), geometry: sized(head(person)) },
      { ...part, name: 'hat', parent: 'head', position: at(CROWN.x, CROWN.y, 0), geometry: sized(hats[person.hat](person.hatInks)) },
      ...([['arm-left', -1], ['arm-right', 1]] as const).map(([name, side]) => ({
        ...part, name, parent: 'body', position: at(SHOULDER.x, SHOULDER.y, side * SHOULDER.z * girth), geometry: sized(arm(person)),
      })),
      { ...part, name: 'handkerchief', parent: 'arm-right', position: at(0, -0.4, 0), geometry: sized(near) },
      { ...part, name: 'handkerchief-end', parent: 'handkerchief', position: at(-0.09, FOLD, 0), geometry: sized(far) },
    ],
  };
}
