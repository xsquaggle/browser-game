/**
 * Who rides in the night carriage. They are cut from the same cloth as the passengers of the day train, but one sees them
 * from behind, small and upside down. So they have broad heads with ears that stick out, square shoulders, and no neck.
 * What is on their heads hangs plumb whichever way up the carriage is, and tapers all the way, or it would be a leg in a stocking.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { crease, curve, ink, join, rod, turned } from '../kit.ts';
import type { FixtureModel, ModelPart } from '../types.ts';
import { loft, oval } from './loft.ts';
import { CROWN, HEAD, NECK, SHOULDER, arm, head } from './people.ts';
import type { Hair, Person } from './people.ts';

const ball = (radius: number, across = 12, down = 8) => crease(new SphereGeometry(radius, across, down), Math.PI);

/** Pale enough by night to show against lamplight and against the dark. */
const pale = (geometry: BufferGeometry, name: InkName = 'paper') => ink(geometry, name, { tone: 0.35 });

/** Where a piece of tail turns pale. Seen across the shed, pale spreads, so it gets less than red. */
const PALE = 0.66;
/** On a short piece it gets at least this much, in metres, or it is a slit. */
const BAND = 0.055;

type Row = readonly [height: number, radius: number, aside?: number];

/** A tube of knitted cloth in bands. `ends` says where they begin and end, from 0 to 1. The first is in the cap's own ink, the next pale, and so on. */
function knitted(rows: readonly Row[], main: InkName, ends: readonly number[], sides: number): BufferGeometry[] {
  const from = rows[0]![0];
  const long = rows[rows.length - 1]![0] - from;
  const ring = (y: number) => {
    const i = Math.max(1, rows.findIndex(([at]) => at >= y - 1e-6));
    const [[a, ra, sa = 0], [b, rb, sb = 0]] = [rows[i - 1]!, rows[i]!];
    const share = (y - a) / (b - a);
    const radius = ra + share * (rb - ra);
    return oval(y, radius, radius, sides, [0, sa + share * (sb - sa)]);
  };
  return ends.slice(1).map((high, band) => {
    const low = ends[band]!;
    const skin = loft([0, 0.33, 0.67, 1].map((share) => ring(from + (low + share * (high - low)) * long)), { caps: false, fold: 80 });
    return band % 2 ? pale(skin) : ink(skin, main);
  });
}

export interface Cap {
  main: InkName;
  /** A ball, and not a flared brush: that was the foot of the leg. */
  tassel: readonly [name: InkName, radius: number];
  /** Length of every loose piece of its tail, and its radius from where the tail begins to where it ends. */
  tail: readonly number[];
  thin: readonly [number, number];
  /** To which side it flops: 1 is the sleeper's right. */
  flop: 1 | -1;
}

/** Everybody's cap but one. */
export const short = (main: InkName, flop: 1 | -1): Cap => ({ main, tassel: [main, 0.078], tail: [0.1, 0.09], thin: [0.118, 0.045], flop });
/** Two metres from the brim to the ball. */
export const LONG: Cap = { main: 'vermilion', tassel: ['brass', 0.14], tail: [0.37, 0.37, 0.37, 0.37], thin: [0.16, 0.075], flop: 1 };

/** The bag of a cap ends this high above the crown, and this far aside. */
const SOFT = { y: 0.2, z: 0.075 } as const;
/** How far up on the head a cap sits. The less it hides, the more it is a head with a cap on. */
const UP = 0.02;
/** A little larger than by day, because all that shows of them is what fits between sill and window top. */
const SIZE = 1.15;
/** Their heads are broader than by day, and sit right on the collar. */
const BROAD = { x: 1.12, z: 1.32 } as const;
const LOW = NECK - 0.125;

type Sized = (geometry: BufferGeometry) => BufferGeometry;
type Plain = Omit<ModelPart, 'name' | 'geometry'>;

/** A nightcap: a soft bag with a rolled brim wider than the head, and a tail in loose pieces that flops to one side. */
function nightcap({ main, tassel: [colour, radius], tail, thin: [thick, thin], flop }: Cap, part: Plain, sized: Sized, size: number): ModelPart[] {
  const bag = curve([[0.03, 0.198], [0.08, 0.196], [0.14, 0.168], [SOFT.y, thick]], 3)
    .map(([y, r]): Row => [y, r, flop * SOFT.z * (Math.max(0, y - 0.05) / (SOFT.y - 0.05)) ** 1.4]);
  const parts: ModelPart[] = [{
    ...part, name: 'hat', parent: 'head', position: new Vector3(CROWN.x, CROWN.y + UP, 0).multiplyScalar(size),
    geometry: sized(join(
      pale(turned(curve([[0.15, -0.045], [0.208, -0.052], [0.232, -0.005], [0.214, 0.04], [0.16, 0.048]], 3), 24)),
      ...knitted(bag, main, [0, 0.4, 0.62, 1], 20),
      // Fills the bend where the tail folds over.
      ink(ball(thick * 1.06, 14, 10).translate(0, SOFT.y, flop * SOFT.z), main),
    )),
  }];
  const total = tail.reduce((sum, piece) => sum + piece, 0);
  let done = 0;
  tail.forEach((piece, i) => {
    const at = (y: number) => thick + ((done + y) / total) * (thin - thick);
    // The first piece of a short tail is mostly inside the bend, and a band on it would be a sliver.
    const bands = i === 0 && piece < thick + BAND ? [0, 1] : [0, Math.min(PALE, 1 - BAND / piece), 1];
    const pieces = knitted([[-0.012, at(0)], [piece, at(piece)]], main, bands, 14);
    if (i === tail.length - 1) pieces.push(ink(ball(radius, 14, 10).translate(0, piece + radius * 0.75, 0), colour));
    const position = i === 0 ? new Vector3(0, SOFT.y, flop * SOFT.z) : new Vector3(0, tail[i - 1]!, 0);
    parts.push({ ...part, name: `tail-${i + 1}`, parent: i === 0 ? 'hat' : `tail-${i}`, position: position.multiplyScalar(size), geometry: sized(join(...pieces)) });
    done += piece;
  });
  return parts;
}

/** A small scarf, and round it fat rollers that lie along the look, so that from before and behind they are rings. */
function curlers(roll: InkName, scarf: InkName): BufferGeometry {
  const roller = () => join(
    ink(turned([[0.036, -0.1], [0.07, -0.1], [0.078, -0.08], [0.07, 0], [0.078, 0.08], [0.07, 0.1], [0.036, 0.1], [0.036, -0.1]], 16).rotateZ(Math.PI / 2), roll),
    // The hole goes through, but nobody has to see what lies behind it.
    pale(turned([[0, -0.07], [0.038, -0.07], [0.038, 0.07], [0, 0.07]], 12).rotateZ(Math.PI / 2)),
  );
  return join(
    ink(turned(curve([[0.17, -0.04], [0.19, 0.0], [0.165, 0.07], [0.09, 0.118], [0, 0.128]], 3), 22).scale(1, 1, 1.06), scarf),
    ...[-1.62, -0.81, 0, 0.81, 1.62].map((angle) => roller().translate(-0.01, 0.02 + Math.cos(angle) * 0.19, Math.sin(angle) * 0.25)),
  );
}

/** Worn around the head at the height of the eyes, over the ears. Measured from the neck, like the head. */
function mask(): BufferGeometry[] {
  const y = HEAD.y + 0.02;
  const round = (geometry: BufferGeometry) => geometry.scale(BROAD.x * 0.98, 1, BROAD.z * 0.9).translate(HEAD.x, y, 0);
  return [
    ink(round(turned([[0.14, -0.05], [0.194, -0.046], [0.194, 0.008], [0.14, 0.012]], 24)), 'navy'),
    ink(round(turned([[0.14, 0.004], [0.2, 0.006], [0.2, 0.026], [0.14, 0.03]], 24)), 'brass'),
    ...[-1, 1].map((side) => ink(ball(1, 12, 8).scale(0.035, 0.066, 0.08).translate(HEAD.x + 0.17, y - 0.01, side * 0.08), 'navy')),
  ];
}

/** A bear, held by one paw. The paw is the origin, and the bear lies along +y from it. */
function bear(): BufferGeometry {
  const fur: InkName = 'rust';
  type Spot = readonly [number, number, number];
  const limb = (from: Spot, to: Spot, radius: number) => join(ink(rod([from, to], radius, { sides: 8 }), fur), ink(ball(radius * 1.08, 8, 6).translate(...to), fur));
  return join(
    ink(ball(1).scale(0.095, 0.125, 0.115).translate(0, 0.24, 0), fur),
    ink(ball(0.105).translate(0, 0.42, 0), fur),
    ...[-1, 1].map((side) => ink(ball(0.05, 9, 6).scale(0.6, 1, 1).translate(0, 0.505, side * 0.085), fur)),
    // The arm that is held, the other, and two legs that kick.
    limb([0, 0.31, 0.06], [0, 0.02, 0.02], 0.04),
    limb([0, 0.31, -0.08], [0.03, 0.42, -0.2], 0.04),
    limb([0, 0.16, 0.06], [0.05, 0.08, 0.15], 0.047),
    limb([0, 0.16, -0.06], [0.05, 0.05, -0.12], 0.047),
    ink(ball(0.05, 9, 6).scale(1, 0.8, 0.95).translate(0.082, 0.405, 0), 'wheat'),
    ink(ball(0.018, 6, 4).translate(0.13, 0.415, 0), 'navy'),
  );
}

/** A nightshirt with shoulders that have an edge, and a flat collar in a colour of its own. */
function nightshirt({ coat: name, trim, girth = 1 }: Person): BufferGeometry {
  const rows = [[-0.16, 0.3], [0, 0.325], [0.2, 0.31], [0.36, 0.305], [0.435, 0.285], [0.5, 0.19], [0.54, 0.11]] as const;
  const flat = [[0.43, 0.2], [0.424, 0.312], [0.448, 0.318], [0.505, 0.25], [0.565, 0.17], [0.59, 0.1]] as const;
  const collar = loft(flat.map(([y, z]) => oval(y, z * 0.76 * girth, z * girth, 26, [-0.01, 0], 2.7)), { fold: 60 });
  return join(
    pale(loft(rows.map(([y, z]) => oval(y, z * 0.74 * girth, z * girth, 26, [-0.01, 0], 2.7)), { fold: 38 }), name),
    ink(collar, trim),
  );
}

/** Their ears stick out under the brim. Nothing else says so quickly that one sees a head from behind. */
function ears({ skin }: Person): BufferGeometry[] {
  return [-1, 1].map((side) => ink(ball(1, 10, 8).scale(0.034, 0.075, 0.062).rotateX(side * 0.25).translate(HEAD.x - 0.03, HEAD.y - 0.035, side * (HEAD.radius.z * BROAD.z + 0.03)), skin, { tone: 0.2 }));
}

export interface Sleeper extends Pick<Person, 'skin' | 'coat' | 'trim' | 'girth'> {
  cap?: Cap;
  extra?: 'curlers' | 'mask' | 'bear';
  hair: Hair;
  hairInk: InkName;
  /** Compared with the other sleepers. */
  size?: number;
}

/** Builds a sleeper as a model of moving parts, with the same names as those of a passenger. */
export function sleeper({ cap, extra, size: share = 1, ...person }: Sleeper): FixtureModel {
  const size = SIZE * share;
  const own: Person = { ...person, collar: 'round', hat: 'cap', hatInks: { main: 'paper', trim: 'paper' } };
  const at = (x: number, y: number, z: number) => new Vector3(x, y, z).multiplyScalar(size);
  const sized: Sized = (geometry) => geometry.scale(size, size, size);
  const part = { material: 'solid', castsShadow: false } as const;
  const broad = head(own).translate(-HEAD.x, 0, 0).scale(BROAD.x, 1, BROAD.z).translate(HEAD.x, 0, 0);
  return {
    class: 'fixture',
    parts: [
      { ...part, name: 'body', geometry: sized(nightshirt(own)) },
      { ...part, name: 'head', parent: 'body', position: at(0, LOW, 0), geometry: sized(join(broad, ...ears(own), ...(extra === 'mask' ? mask() : []))) },
      ...(cap ? nightcap(cap, part, sized, size) : []),
      ...(extra === 'curlers' ? [{ ...part, name: 'hat', parent: 'head', position: at(CROWN.x, CROWN.y + UP, 0), geometry: sized(curlers('vermilion', 'bottle')) }] : []),
      ...([['arm-left', -1], ['arm-right', 1]] as const).map(([name, side]) => ({
        ...part, name, parent: 'body', position: at(SHOULDER.x, SHOULDER.y - 0.06, side * 0.2 * (person.girth ?? 1)), geometry: sized(arm(own)),
      })),
      ...(extra === 'bear' ? [{ ...part, name: 'bear', parent: 'arm-left', position: at(0, -0.4, 0), geometry: sized(bear()) }] : []),
    ],
  };
}
