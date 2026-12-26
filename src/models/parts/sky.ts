/**
 * What the sky cloths share: where they hang, how they curve at both ends, how a sky is painted in bands,
 * and how a sandbag balances a cloth.
 */
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { hung, ink, join, rod, turned } from '../kit.ts';
import type { ModelPart } from '../types.ts';
import { sheet, surface } from './ironwork.ts';
import { CLOTH_Z } from './shed-measures.ts';

export const MIDDLE = 32.6;
export const HALF = 18.5;
/** Radius of the curve at each end, and how far it goes round: under 45 degrees, where the grain changes direction. */
export const BEND = 5;
export const ROUND = 0.75;
export const BOTTOM = -2.5;
export const TOP = 16.3;
/** How far the upper edge hangs through between two ropes. */
export const SAG = 0.85;
export const ROPES = 7;
export const GALLERY = { y: 21.2, z: CLOTH_Z - 1.1 };
/** A sandbag hangs this far beside the rope that it balances, from a sheave of this radius. */
export const BAG = { out: 0.85, sheave: 0.16 };
/** All sandbags hang this far in front of the gallery's middle: behind every cloth, with all their width. */
const BAGS_HANG = 0.55;

export const LENGTH = HALF * 2 + BEND * ROUND * 2;
/** How far the curved ends reach beyond the flat part. */
export const ENDS = BEND * Math.sin(ROUND);

/**
 * A later cloth is let down from the gallery: nothing of it shows above `slot`, and it comes down by `flown`. Once it
 * is `hides` out of the slot, it covers the upper edge of the cloth behind it. Its sandbags go up by `hauled`, behind
 * both, and come up over its edge at the end.
 */
export const LET_DOWN = { slot: GALLERY.y - 0.42, flown: 23.5, hides: GALLERY.y - 0.42 - (TOP - SAG) + 0.3, hauled: 6 } as const;

/** A spot on a cloth, seen from above: `u` runs from its left end to its right one. `forward` is how far it hangs in front of the first cloth. */
export function along(u: number, forward = 0): [x: number, z: number] {
  const bend = BEND * ROUND;
  let way = u * LENGTH;
  if (way < bend) {
    const angle = (bend - way) / BEND;
    return [MIDDLE - HALF - BEND * Math.sin(angle), CLOTH_Z + forward + BEND - BEND * Math.cos(angle)];
  }
  way -= bend;
  if (way < HALF * 2) return [MIDDLE - HALF + way, CLOTH_Z + forward];
  const angle = (way - HALF * 2) / BEND;
  return [MIDDLE + HALF + BEND * Math.sin(angle), CLOTH_Z + forward + BEND - BEND * Math.cos(angle)];
}

/** Height of the upper edge. It is held at the ropes and hangs between them. */
export function edge(u: number): number {
  const between = (u * (ROPES - 1)) % 1;
  return TOP - SAG * 4 * between * (1 - between);
}

/** A sky from the horizon up, in shares of the cloth's height. A band goes over to the next colour in its upper part, in a spray. */
export type Bands = readonly (readonly [from: number, to: number, InkName, InkName])[];

/** The painted side of a cloth. */
export function bands(sky: Bands, forward = 0): BufferGeometry[] {
  const height = TOP - BOTTOM;
  const columns = (ROPES - 1) * 8;
  const at = (u: number, share: number): [number, number, number] => {
    const [x, z] = along(u, forward);
    return [x, Math.min(BOTTOM + height * share, edge(u)), z];
  };
  return sky.map(([from, to, low, high], i) =>
    ink(surface(columns, i === sky.length - 1 ? 4 : 2, (u, v) => at(u, from + (to - from) * v)), low, {
      to: high,
      blend: ({ y }) => (low === high ? 0 : Math.max(0, (((y - BOTTOM) / height - from) / (to - from) - 0.36) / 0.64)),
    }),
  );
}

/** The back of a cloth is bare canvas. It hangs so far `behind` the painted side. */
export function bare(forward = 0, behind = 0.08): BufferGeometry {
  const height = TOP - BOTTOM;
  const back = surface((ROPES - 1) * 8, 1, (u, v) => {
    const [x, z] = along(1 - u, forward);
    return [x, Math.min(BOTTOM + height * v, edge(1 - u)), z - behind];
  });
  return ink(back, 'timber', { tone: -0.1 });
}

/** A pole sewn into the lower edge keeps a cloth straight. */
export function pole(forward = 0): BufferGeometry {
  return ink(rod(Array.from({ length: 49 }, (_, i) => { const [x, z] = along(i / 48, forward); return [x, BOTTOM, z] as const; }), 0.13, { sides: 6 }), 'timber');
}

/**
 * A sandbag for the rope at `x`. It hangs `reach` beside that rope, to the right or with a minus to the left, with its
 * foot at `low`. The rope runs on from the big pulley over a small sheave, far enough for a swinging bag to miss the
 * rope of the cloth, and back far enough for a later cloth to come down in front of the bag. Bag and line swing when
 * the hall shakes, on their own length of rope.
 */
export function counterweight(x: number, reach: number, low: number): BufferGeometry[] {
  const { y, z } = GALLERY;
  const back = z + BAGS_HANG;
  const side = Math.sign(reach);
  const out = x + reach;
  const sheave = [out - side * BAG.sheave, y + 0.25, back] as const;
  const leaves = [out, sheave[1], back] as const;
  const rope = leaves[1] - (low + 0.4);
  return [
    ink(rod([[x, y + 0.55, z + 0.95], [sheave[0], sheave[1] + BAG.sheave, back]], 0.04, { sides: 4 }), 'paper', { tone: -0.4 }),
    ink(turned([[BAG.sheave, -0.08], [BAG.sheave, 0.08], [0, 0.08]], 10).rotateX(Math.PI / 2).translate(...sheave), 'brass'),
    hung(ink(rod([[...leaves], [out, low + 0.9, back]], 0.04, { sides: 4 }), 'paper', { tone: -0.4 }), leaves, rope),
    hung(sandbag(out, low, back), leaves, rope),
  ];
}

/** A sandbag with its foot at `low`, tied off at the neck. */
function sandbag(x: number, low: number, z: number): BufferGeometry {
  return ink(turned([[0.05, -0.1], [0.3, 0], [0.4, 0.22], [0.36, 0.5], [0.16, 0.8], [0.09, 0.88], [0.17, 1.02]], 12).translate(x, low, z), 'timber');
}

/** Something painted on the flat part of a cloth: its outline in metres along the strip and up. */
export function patch(outline: readonly (readonly [number, number])[], name: InkName, forward: number): BufferGeometry {
  return ink(sheet(outline.map(([x, y]) => [x, y])).translate(0, 0, CLOTH_Z + forward), name);
}

export interface LaterCloth {
  sky: Bands;
  /** How far it hangs in front of the first cloth. Leave a hand's breadth between two cloths, and stay behind the sun. */
  forward: number;
  /** Clouds and stars, made with patch(). */
  painted: readonly BufferGeometry[];
  /** A sky that is dark at the top needs a pale hem there, or its edge is lost against the hall. */
  hem?: InkName;
  /** For each of its seven sandbags: how far beside its rope it hangs, and how high its foot. No two cloths may agree. */
  bag(rope: number): { reach: number; low: number };
}

/** Height of the hem along the top of a cloth, where its rings are sewn on. */
const HEM = 0.2;

/** Where the ropes of a later cloth's sandbags come down: from behind the beam under the gallery, where no sheave is seen. */
const BEHIND_BEAM = { y: GALLERY.y - 0.7, z: GALLERY.z + BAGS_HANG } as const;
/** A bag must hang clear of that beam. */
const HIGHEST_BAG = GALLERY.y - 0.78 - 0.2;

/**
 * The parts of a cloth that is let down in front of the first one. The renderer moves them, so they have no
 * animation: `cloth` comes down by LET_DOWN.flown, `weights` are the sandbags where they hang in the end, which go
 * up by LET_DOWN.hauled, and `hauling` are the ropes above them, which end where the bags are.
 */
export function letDown({ sky, forward, painted, hem, bag }: LaterCloth): ModelPart[] {
  const rings: BufferGeometry[] = [];
  if (hem) rings.push(ink(surface((ROPES - 1) * 8, 1, (u, v) => { const [x, z] = along(u, forward + 0.02); return [x, edge(u) - HEM * (1 - v), z]; }), hem));
  const hauling: BufferGeometry[] = [];
  const weights: BufferGeometry[] = [];
  const { y: top, z } = BEHIND_BEAM;
  for (let i = 0; i < ROPES; i++) {
    const [x, at] = along(i / (ROPES - 1), forward);
    // Flatter than the rings of the first cloth, to stay behind the sun.
    rings.push(ink(turned([[0.24, -0.02], [0.24, 0.02], [0, 0.02]], 12).rotateX(Math.PI / 2).translate(x, TOP - 0.16, at + 0.03), 'brass'));
    const { reach, low } = bag(i);
    if (low + 1.02 > HIGHEST_BAG) throw new Error('This sandbag would hang in the beam under the gallery');
    const leaves = [x + reach, top, z] as const;
    const rope = top - (low + 0.4);
    weights.push(
      hung(ink(rod([[...leaves], [leaves[0], low + 0.9, z]], 0.04, { sides: 4 }), 'paper', { tone: -0.4 }), leaves, rope),
      hung(sandbag(leaves[0], low, z), leaves, rope),
    );
    hauling.push(ink(rod([[...leaves], [leaves[0], top - LET_DOWN.hauled, z]], 0.04, { sides: 4 }), 'paper', { tone: -0.4 }));
  }
  const part = (name: string, pieces: BufferGeometry[]): ModelPart => ({ name, material: 'solid', castsShadow: false, geometry: join(...pieces) });
  // Its back is close behind it, in front of whatever is painted on the cloth before.
  return [part('cloth', [...bands(sky, forward), ...painted, ...rings, bare(forward, 0.02), pole(forward)]), part('hauling', hauling), part('weights', weights)];
}
