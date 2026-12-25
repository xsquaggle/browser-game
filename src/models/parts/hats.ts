/**
 * Twelve hats. Each is worn at the crown of the head, which is y = 0 here, and faces +x.
 * With `far` it is the same outline in very few triangles.
 */
import { Shape, SphereGeometry } from 'three';
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { crease, curve, ink, join, plate, turned } from '../kit.ts';
import { loft, oval } from './loft.ts';

/** The felt, straw or cloth, and the ribbon or whatever else is on it. */
export interface HatInks {
  main: InkName;
  trim: InkName;
}

const ALL_SMOOTH = Math.PI;
const ball = (radius: number, across = 14, down = 10) => crease(new SphereGeometry(radius, across, down), ALL_SMOOTH);

/** Hats sit a little back on the head, so that the brim shows from behind. */
const worn = (tilt: number, y: number, x = 0) => (geometry: BufferGeometry) => geometry.rotateZ(tilt).translate(x, y, 0);

/** A brim that curls up by `lift` at its edge, two centimetres thick. It is closed below, for when the hat is raised. */
function brim(reach: number, lift: number, sides: number): BufferGeometry {
  return turned([[0, -0.012], ...curve([[reach * 0.62, -0.012], [reach * 0.92, lift * 0.5], [reach, lift]], 2), [reach - 0.012, lift + 0.022], ...curve([[reach * 0.9, lift * 0.5 + 0.022], [reach * 0.62, 0.012], [0.12, 0.014]], 1)], sides);
}

type MakeHat = (inks: HatInks, far: boolean) => BufferGeometry;

export const hats = {
  /** Tall, waisted, and the first thing in the picture. */
  topper({ main, trim }, far) {
    const put = worn(-0.05, -0.05);
    const n = far ? 9 : 24;
    if (far) return join(ink(put(turned([[0.29, 0], [0.29, 0.03], [0.17, 0.03], [0.165, 0.2], [0.195, 0.42], [0, 0.42]], n)), main));
    return join(
      ink(put(brim(0.295, 0.05, n)), main),
      ink(put(turned([[0.172, 0], ...curve([[0.168, 0.1], [0.166, 0.24], [0.198, 0.405]], 3), [0.19, 0.425], [0.17, 0.42], [0, 0.405]], n)), main),
      ink(put(turned([[0.174, 0.012], [0.185, 0.016], [0.181, 0.092], [0.17, 0.096]], n)), trim),
    );
  },

  /** A flat white cap with a pompom, and two ribbons down the back. */
  sailor({ main, trim }, far) {
    const put = worn(0.1, -0.035);
    const n = far ? 9 : 24;
    if (far) return join(ink(put(turned([[0.17, 0], [0.26, 0.1], [0.12, 0.14], [0, 0.14]], n)), main), ink(put(ball(0.06, 6, 4).translate(0, 0.17, 0)), trim));
    return join(
      ink(put(turned([[0.166, -0.03], [0.176, -0.025], [0.178, 0.045], [0.165, 0.05]], n)), trim === 'vermilion' ? 'navy' : trim),
      ink(put(turned(curve([[0.168, 0.035], [0.235, 0.075], [0.262, 0.105], [0.225, 0.14], [0.12, 0.148], [0, 0.145]], 2), n)), main),
      ink(put(ball(0.066, 11, 8).translate(0, 0.185, 0)), trim),
      ...[-1, 1].map((side) => ink(put(plate([[-0.022, 0], [0.022, 0], [0.034, -0.2], [0, -0.17], [-0.034, -0.2]], 0.014, { bevel: 0.003 }).rotateY(-Math.PI / 2).rotateX(side * 0.16).rotateZ(-0.18).translate(-0.18, 0.02, side * 0.03)), 'navy')),
    );
  },

  /** A brim as wide as the shoulders, dipping at one side, with a bow. */
  'wide-brim'({ main, trim }, far) {
    const put = worn(0.12, -0.05);
    const n = far ? 12 : 28;
    const sheet = (reach: number, y: number) => Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI * 2;
      const wave = reach > 0.25 ? -0.075 * Math.cos(angle * 2 + 0.5) - 0.045 * Math.sin(angle) : 0;
      return [Math.cos(angle) * reach, y + wave * ((reach - 0.2) / 0.25), -Math.sin(angle) * reach * 1.06] as const;
    });
    const rows = far ? [[0.44, -0.01], [0.44, 0.015], [0.17, 0.03], [0.14, 0.17], [0.05, 0.2]] : [[0.12, -0.02], [0.3, -0.02], [0.42, -0.012], [0.445, 0], [0.42, 0.014], [0.3, 0.008], [0.17, 0.012]];
    const cloth = ink(put(loft(rows.map(([r, y]) => sheet(r!, y!)), { caps: true, fold: 60 })), main);
    if (far) return join(cloth);
    return join(
      cloth,
      ink(put(turned(curve([[0.178, 0], [0.178, 0.09], [0.145, 0.175], [0.07, 0.205], [0, 0.208]], 3), 24)), main),
      ink(put(turned([[0.18, 0.012], [0.19, 0.016], [0.187, 0.075], [0.176, 0.08]], 26)), trim),
      // The bow at the back, two loops and a knot.
      ...[-1, 1].map((side) => ink(put(ball(1, 12, 8).scale(0.035, 0.062, 0.1).rotateX(side * 0.5).translate(-0.2, 0.055, side * 0.1)), trim)),
      ink(put(ball(0.038, 9, 7).translate(-0.215, 0.045, 0)), trim),
    );
  },

  /** A soft cap that hangs over at the back, with a short peak. */
  cap({ main, trim }, far) {
    const put = worn(-0.02, -0.05);
    const rows = [[-0.025, 0.165, 0.158, 0], [0.02, 0.215, 0.212, -0.03], [0.075, 0.225, 0.222, -0.035], [0.12, 0.17, 0.17, -0.02], [0.14, 0.06, 0.06, 0]] as const;
    const crown = ink(put(loft(rows.map(([y, x, z, back]) => oval(y, x, z, far ? 9 : 26, [back, 0], 2.1)), { fold: 70 })), main);
    if (far) return join(crown);
    return join(
      crown,
      ink(put(plate(new Shape().moveTo(0, -0.15).lineTo(0.05, -0.15).bezierCurveTo(0.17, -0.12, 0.17, 0.12, 0.05, 0.15).lineTo(0, 0.15).closePath(), 0.03, { bevel: 0.009, steps: 8 }).rotateX(-Math.PI / 2).rotateZ(-0.18).translate(0.12, -0.005, 0)), main, { tone: -0.2 }),
      ink(put(ball(0.03, 10, 6).scale(1, 0.6, 1).translate(0, 0.145, 0)), trim),
    );
  },

  /** Round as a pudding, with a tight curled brim. */
  bowler({ main, trim }, far) {
    const put = worn(-0.02, -0.055);
    const n = far ? 9 : 24;
    if (far) return join(ink(put(turned([[0.265, 0.02], [0.18, 0.02], [0.175, 0.14], [0.1, 0.24], [0, 0.25]], n)), main));
    return join(
      ink(put(brim(0.268, 0.055, n)), main),
      ink(put(turned(curve([[0.176, 0], [0.183, 0.09], [0.155, 0.19], [0.085, 0.24], [0, 0.25]], 3), n)), main),
      ink(put(turned([[0.178, 0.01], [0.189, 0.014], [0.191, 0.062], [0.18, 0.066]], n)), trim),
    );
  },

  /** A starched white cornette. Its two wings are wider than the person. */
  cornette({ main }, far) {
    const steps = far ? 3 : 8;
    // A wing is a folded sheet: a ridge on top, and a flap that hangs down before and behind it.
    const wing = (side: 1 | -1) => {
      const rows = Array.from({ length: steps + 1 }, (_, i) => {
        const u = i / steps;
        // The tip is cut square and its lower edge is tucked in, so that it reads as starched linen.
        const out = side * (-0.01 + u * 0.46);
        const low = side * (-0.01 + u * 0.46 - 0.05 * u ** 4);
        const ridge = 0.2 - 0.085 * Math.sin(u * Math.PI) + 0.045 * u ** 2;
        const flap = 0.21 - 0.075 * u ** 1.4;
        const spread = 0.05 + 0.13 * (1 - u ** 1.6) + 0.03 * u;
        const lean = -0.02 - u * 0.07;
        return [
          [lean, ridge, out], [lean - spread * 0.55, ridge - flap * 0.45, out], [lean - spread, ridge - flap, low],
          [lean - spread + 0.03, ridge - flap - 0.006, low], [lean, ridge - 0.045, out], [lean + spread - 0.03, ridge - flap - 0.006, low],
          [lean + spread, ridge - flap, low], [lean + spread * 0.55, ridge - flap * 0.45, out],
        ] as const;
      });
      return loft(rows, { flip: side > 0, fold: 55 });
    };
    const veil = [[-0.33, 0.21, 0.27, -0.045], [-0.24, 0.185, 0.2, -0.035], [-0.05, 0.172, 0.165, -0.015], [0.08, 0.13, 0.13, -0.01], [0.13, 0.05, 0.05, 0]] as const;
    return join(
      ink(loft(veil.map(([y, x, z, back]) => oval(y, x, z, far ? 8 : 18, [back, 0], 2.1).map(([px, py, pz]) => [Math.min(px, y < -0.1 ? 0.02 : 1), py, pz] as const)), { fold: 60 }), main, { tone: -0.12 }),
      ink(wing(1), main, { tone: 0.1 }),
      ink(wing(-1), main, { tone: 0.1 }),
    );
  },

  /** Felt with a dent, and a feather that nods with every bump. */
  feather({ main, trim }, far) {
    const put = worn(-0.04, -0.05);
    const n = far ? 9 : 24;
    const vane = curve([[0, 0], [0.05, 0.12], [0.055, 0.26], [0.02, 0.4], [-0.05, 0.5]], far ? 1 : 4);
    const back = curve([[-0.05, 0.5], [-0.045, 0.38], [-0.03, 0.24], [-0.025, 0.1], [0, 0]], far ? 1 : 4).slice(1, -1);
    const plume = ink(plate([...vane, ...back], 0.022, { bevel: 0.006 }).rotateY(Math.PI * 0.32).rotateX(0.25).rotateZ(0.35).translate(-0.06, 0.05, 0.18), trim === 'paper' ? 'vermilion' : 'paper');
    if (far) return join(ink(put(turned([[0.26, 0.01], [0.17, 0.02], [0.14, 0.17], [0, 0.2]], n)), main), plume);
    const rows = [[0, 0.176, 0.172], [0.1, 0.165, 0.155], [0.18, 0.14, 0.105], [0.205, 0.1, 0.06], [0.185, 0.07, 0.02]] as const;
    return join(
      ink(put(brim(0.262, 0.04, n)), main),
      ink(put(loft(rows.map(([y, x, z]) => oval(y, x, z, n)), { fold: 60 })), main),
      ink(put(turned([[0.178, 0.01], [0.188, 0.014], [0.183, 0.052], [0.174, 0.056]], n)), trim),
      plume,
    );
  },

  /** Straw, dead level, flat on top. */
  boater({ main, trim }, far) {
    const put = worn(0, -0.045);
    const n = far ? 10 : 28;
    if (far) return join(ink(put(turned([[0.31, 0], [0.31, 0.03], [0.175, 0.03], [0.175, 0.15], [0, 0.15]], n)), main));
    return join(
      ink(put(turned([[0, -0.01], [0.312, -0.01], [0.32, 0.005], [0.312, 0.02], [0.17, 0.02]], n)), main),
      ink(put(turned([[0.174, 0.01], [0.174, 0.14], [0.162, 0.155], [0, 0.157]], n)), main),
      ink(put(turned([[0.176, 0.02], [0.186, 0.024], [0.186, 0.094], [0.176, 0.098]], n)), trim),
      ...[-1, 1].map((side) => ink(put(plate([[0, 0], [0.085, 0.045], [0.085, -0.045]], 0.02, { bevel: 0.005 }).rotateY((side * Math.PI) / 2).translate(-0.02, 0.058, 0.185).rotateY(Math.PI * 0.62)), trim)),
    );
  },

  /** Long cloth wound in broad folds that cross at the front. */
  turban({ main, trim }, far) {
    const n = far ? 9 : 24;
    const rows = [[-0.09, 0.168, 0.165], [-0.03, 0.225, 0.215], [0.06, 0.235, 0.225], [0.15, 0.18, 0.175], [0.2, 0.07, 0.07]] as const;
    const wound = ink(loft(rows.map(([y, x, z]) => oval(y, x, z, n, [-0.005, 0])), { fold: 70 }).rotateZ(0.12), main);
    if (far) return join(wound);
    // Each fold is a tilted ring, one over the other.
    const fold = (radius: number, y: number, tilt: number, lean: number, thick: number) =>
      turned(curve([[radius - 0.045, -thick], [radius, -thick * 0.6], [radius + 0.014, 0], [radius, thick * 0.6], [radius - 0.045, thick]], 1), 24).rotateX(tilt).rotateZ(lean).translate(-0.005, y, 0);
    return join(
      wound,
      ink(fold(0.222, 0.0, 0.32, 0.18, 0.055), main, { tone: 0.12 }),
      ink(fold(0.224, 0.045, -0.3, 0.2, 0.055), main, { tone: -0.12 }),
      ink(fold(0.2, 0.115, 0.26, 0.12, 0.05), main, { tone: 0.06 }),
      ink(ball(1, 12, 8).scale(0.05, 0.05, 0.06).translate(0.0, 0.2, 0), trim),
    );
  },

  /** A kerchief knotted under the chin, with its corner down the back. */
  scarf({ main, trim }, far) {
    const n = far ? 8 : 22;
    const rows = [[-0.27, 0.13, 0.13, -0.04], [-0.2, 0.172, 0.168, -0.035], [-0.08, 0.186, 0.178, -0.018], [0.03, 0.178, 0.17, -0.005], [0.1, 0.12, 0.115, 0], [0.132, 0.04, 0.04, 0]] as const;
    const cloth = ink(loft(rows.map(([y, x, z, back]) => oval(y, x, z, n, [back, 0], 2.1).map(([px, py, pz]) => [Math.min(px, 0.055 + Math.max(0, y + 0.14) * 0.7), py, pz] as const)), { fold: 60 }), main);
    if (far) return join(cloth);
    return join(
      cloth,
      // The corner that hangs between the shoulders, and a border of dots along it.
      ink(plate([[-0.15, 0], [0, -0.2], [0.15, 0], [0.1, 0.06], [-0.1, 0.06]], 0.026, { bevel: 0.008 }).rotateY(-Math.PI / 2).rotateZ(-0.24).translate(-0.215, -0.24, 0), main, { tone: 0.12 }),
      ...[-1, 0, 1].map((i) => ink(ball(0.018, 7, 5).translate(-0.222 - (1 - Math.abs(i)) * 0.03, -0.29 - (1 - Math.abs(i)) * 0.07, i * 0.066), trim)),
      ...[-1, 1].map((side) => ink(plate([[0, 0], [0.09, -0.08], [0.03, -0.1]], 0.03, { bevel: 0.008 }).rotateY((-side * Math.PI) / 2 + side * 0.4).translate(0.1, -0.27, 0), main)),
    );
  },

  /** A hat no bigger than a biscuit, in front of a bun that is bigger than the hat. */
  pillbox({ main, trim }, far) {
    const put = worn(-0.3, 0.012, 0.055);
    const n = far ? 8 : 22;
    const bun = ink(ball(1, far ? 7 : 16, far ? 5 : 11).scale(0.135, 0.125, 0.14).translate(-0.12, 0.1, 0), trim);
    if (far) return join(ink(put(turned([[0.12, 0], [0.12, 0.085], [0, 0.09]], n)), main), bun);
    return join(
      ink(put(turned([[0, 0], [0.118, 0], [0.126, 0.012], [0.122, 0.08], [0.112, 0.09], [0, 0.092]], n)), main),
      ink(put(ball(0.024, 8, 6).translate(0, 0.1, 0)), 'brass'),
      bun,
      // Two pins hold it.
      ...[-1, 1].map((side) => ink(turned([[0.009, -0.17], [0.009, 0.17]], 5).rotateX(side * 0.75).translate(-0.17, 0.12, 0), 'brass')),
      ...[-1, 1].map((side) => ink(ball(0.022, 7, 5).translate(-0.17, 0.12 + 0.12, side * 0.125), 'brass')),
    );
  },

  /** Knitted, with a turned-up rim and a bobble. */
  bobble({ main, trim }, far) {
    const n = far ? 9 : 24;
    const put = worn(0.14, -0.04);
    if (far) return join(ink(put(turned([[0.175, -0.05], [0.18, 0.03], [0.13, 0.14], [0, 0.19]], n)), main), ink(put(ball(0.075, 6, 4).translate(0, 0.23, 0)), trim));
    return join(
      ink(put(turned(curve([[0.166, 0], [0.172, 0.05], [0.14, 0.13], [0.07, 0.175], [0, 0.185]], 3), n)), main),
      ink(put(turned(curve([[0.165, -0.06], [0.19, -0.055], [0.196, 0], [0.188, 0.035], [0.168, 0.035]], 2), n)), trim),
      // Curls of wool, like the sheep has.
      ink(put(ball(0.078, 11, 8).translate(0, 0.235, 0)), trim),
    );
  },
} satisfies Record<string, MakeHat>;

export type Hat = keyof typeof hats;
