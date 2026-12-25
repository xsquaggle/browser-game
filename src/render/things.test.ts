import { describe, expect, it } from 'vitest';
import { MAIN, MOUNTAINS, stateWith } from '../sim/index.ts';
import { stripWidth } from './land.ts';
import { Arrivals, HOUSE, TREE } from './things.ts';

describe.each([MAIN, MOUNTAINS])('on the strip "%s"', (id) => {
  const strip = structuredClone(stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [], mountains: [] }).strips.find((one) => one.id === id)!);
  const { seed, tree, house, ground } = strip.land;
  const cells = seed.length;
  for (let slot = 0; slot < cells; slot++) {
    seed[slot] = (slot * 7919) % 65536;
    tree[slot] = 1;
    house[slot] = slot % 3 === 0 ? 1 : 0;
    // One section flat, the next one raised.
    ground[slot] = slot % 16 < 8 ? 0 : 100;
  }

  it('no tree hides a house from the train, and none falls off the back', () => {
    const arrivals = new Arrivals(strip);
    arrivals.makeRoom(strip);
    for (let slot = 0; slot < cells; slot++) {
      expect(Math.abs(arrivals.acrossOf(strip, slot, TREE)), `tree ${slot}`).toBeLessThan(stripWidth(id) / 2);
      if (house[slot] === 0) continue;
      for (const near of [slot - 1, slot, slot + 1]) {
        const behind = arrivals.acrossOf(strip, slot, HOUSE) - arrivals.acrossOf(strip, (near + cells) % cells, TREE);
        expect(behind, `house ${slot}, tree ${near}`).toBeGreaterThan(0.25);
      }
    }
  });

  it('a tree keeps to its place when the house goes', () => {
    const arrivals = new Arrivals(strip);
    arrivals.makeRoom(strip);
    const placed = Array.from(tree, (_, slot) => arrivals.acrossOf(strip, slot, TREE));
    const empty = structuredClone(strip);
    empty.land.house.fill(0);
    arrivals.makeRoom(empty);
    expect(Array.from(tree, (_, slot) => arrivals.acrossOf(empty, slot, TREE))).toEqual(placed);
  });
});
