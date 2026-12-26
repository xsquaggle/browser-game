/** Which of its models a thing on the land gets, so that a village looks grown and not dealt out. */
import { BufferAttribute } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { varietiesOf } from '../models/registry.ts';
import { CELLS_PER_SECTION } from '../sim/index.ts';
import type { Thing } from '../sim/index.ts';
import { lookOf } from './looks.ts';

/** Rare sights: one thing in so many. All other varieties of its kind share the rest. */
const RARE: Readonly<Record<string, number>> = { 'sheep-3': 6, 'house-3': 5, 'house-4': 5 };

const CHURCH = 'house-4';
/** Cells between two churches. The windows show less, so a passenger never sees both. */
const PARISH = 7 * CELLS_PER_SECTION;
/** Houses no more than this many cells apart are neighbours. Those next to each other never look the same. */
const NEXT_DOOR = 5;
/** Next door but one, a house of the same looks is that much less likely. */
const NEXT_BUT_ONE = 0.2;

const known = new Map<Thing, readonly string[]>();

/** The models that show a kind of thing, in the order in which varieties are numbered. */
export function modelsOf(kind: Thing): readonly string[] {
  let models = known.get(kind);
  if (!models) known.set(kind, (models = varietiesOf(lookOf(kind).model)));
  return models;
}

/**
 * The number of the variety that a newcomer gets. `chance` goes from 0 to 1. `at` tells the variety
 * of the same kind so many cells further on, or -1 if none stands there. `parish` is false where
 * there may be no church at all.
 */
export function pickVariety(kind: Thing, chance: number, at: (cells: number) => number, parish: boolean): number {
  const models = modelsOf(kind);
  const rare = models.map((id) => (RARE[id] ? 1 / RARE[id] : 0));
  const share = (1 - sum(rare)) / rare.filter((weight) => weight === 0).length;
  const weights = rare.map((weight) => weight || share);
  if (kind === 'house') {
    for (const way of [-1, 1]) {
      let met = 0;
      for (let cells = 1; cells <= NEXT_DOOR; cells++) {
        const neighbour = at(cells * way);
        if (neighbour >= 0) weights[neighbour]! *= met++ === 0 ? 0 : NEXT_BUT_ONE;
      }
    }
    const church = models.indexOf(CHURCH);
    const taken = () => Array.from({ length: PARISH - 1 }, (_, i) => i + 1).some((cells) => at(cells) === church || at(-cells) === church);
    if (!parish || taken()) weights[church] = 0;
  }

  let left = chance * sum(weights);
  return Math.max(0, weights.findIndex((weight) => (left -= weight) < 0));
}

/**
 * One geometry of several, to draw all of them in one call. Every vertex knows which one it came from, and each copy says
 * which one it shows. The rest of it still costs its vertices, so this is for simple shapes.
 */
export function allIn(shapes: readonly BufferGeometry[]): BufferGeometry {
  return mergeGeometries(shapes.map((shape, number) => {
    const { count } = shape.getAttribute('position');
    return shape.clone().setAttribute('ofVariety', new BufferAttribute(new Float32Array(count).fill(number), 1));
  }));
}

const sum = (numbers: readonly number[]) => numbers.reduce((total, number) => total + number, 0);
