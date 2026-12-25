import { describe, expect, it } from 'vitest';
import { MAIN, MOUNTAINS, THINGS, stateWith } from '../sim/index.ts';
import { Arrivals, HOUSE, KINDS, SHEEP } from './arrivals.ts';
import { modelsOf } from './varieties.ts';

/** A strip with something of every kind on every other cell, and what stands where. */
function settled(id: string, first: number): (string | null)[][] {
  const strip = structuredClone(stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [], mountains: [] }).strips.find((one) => one.id === id)!);
  const cells = strip.land.seed.length;
  for (let slot = 0; slot < cells; slot++) strip.land.seed[slot] = ((slot + first) * 7919) % 65536;
  const arrivals = new Arrivals(strip);
  for (let slot = 0; slot < cells; slot += 2) for (const k of KINDS.keys()) arrivals.arrive(slot, k, -Infinity);
  arrivals.settle(strip);
  return KINDS.map(({ field }, k) => Array.from({ length: cells }, (_, slot) => (arrivals.stood(slot, k) ? modelsOf(field)[arrivals.stand(strip, slot, k).variety]! : null)));
}

const count = (list: readonly (string | null)[], id: string) => list.filter((one) => one === id).length;

describe('the looks of things on the land', () => {
  const lands = Array.from({ length: 12 }, (_, i) => settled(MAIN, i * 1000));

  it('has a use for every variety', () => {
    const seen = new Set(lands.flat(2));
    for (const thing of THINGS) for (const id of modelsOf(thing)) expect(seen, id).toContain(id);
  });

  it('never puts two equal houses next to each other', () => {
    for (const land of lands) {
      const houses = land[HOUSE]!;
      for (const [slot, house] of houses.entries()) if (house) expect(houses[(slot + 2) % houses.length], `slot ${slot}`).not.toBe(house);
    }
  });

  it('shows no more than one church at a time, and none in the mountains', () => {
    for (const land of lands) {
      const houses = land[HOUSE]!;
      const churches = houses.flatMap((house, slot) => (house === 'house-4' ? [slot] : []));
      expect(churches.length).toBeGreaterThan(0);
      for (const [i, slot] of churches.entries()) {
        const next = churches[i + 1] ?? churches[0]! + houses.length;
        // The windows show less than five sections.
        expect(next - slot).toBeGreaterThan(40);
      }
    }
    expect(settled(MOUNTAINS, 0)[HOUSE]).not.toContain('house-4');
  });

  it('seldom shows a lamb on the back of its mother', () => {
    const sheep = lands.flatMap((land) => land[SHEEP]!).filter((id) => id !== null);
    expect(count(sheep, 'sheep-3') / sheep.length).toBeCloseTo(1 / 6, 1);
  });
});
