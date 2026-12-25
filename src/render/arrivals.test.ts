import { describe, expect, it } from 'vitest';
import { CELL_LENGTH, MAIN, MOUNTAINS, stateWith } from '../sim/index.ts';
import { Arrivals, HOUSE, SHEEP, TREE } from './arrivals.ts';
import { landHeight, stripWidth } from './land.ts';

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

  it('machines reach for the spot where their work will stand, and never into a hill', () => {
    const arrivals = new Arrivals(strip);
    arrivals.makeRoom(strip);
    for (let slot = 0; slot < cells; slot++) {
      const tree = arrivals.spotOf(strip, slot, TREE);
      expect(tree.across).toBeCloseTo(arrivals.acrossOf(strip, slot, TREE), 5);
      // The die covers the whole strip, so it stops at the top of the hill and not at the foot of the house.
      const house = arrivals.spotOf(strip, slot, HOUSE);
      for (const z of [-2, -1, 0, 1, 2]) expect(house.rise, `house ${slot}`).toBeGreaterThan(landHeight(strip, slot - 0.5, z) - 0.15);
    }
  });

  it('a hole follows the land that it was torn from', () => {
    const arrivals = new Arrivals(strip);
    arrivals.makeRoom(strip);
    const gaps: number[] = [];
    for (let slot = 0; slot < cells; slot++) {
      const { along, across, rise } = { ...arrivals.stand(strip, slot, TREE) };
      const [climbs, climbsToFront, bends, bendsToFront] = arrivals.lieAt(strip, slot, TREE);
      for (const [x, z] of [[-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]] as const) {
        const lies = rise + climbs * x + climbsToFront * z + bends * x * x + bendsToFront * z * z;
        gaps.push(Math.abs(lies - landHeight(strip, along - x / CELL_LENGTH, across + z)));
      }
    }
    // Only where two rocks meet does the land have a crease that no hole can follow.
    gaps.sort((a, b) => a - b);
    expect(gaps[Math.floor(gaps.length * 0.9)]).toBeLessThan(id === MAIN ? 0.05 : 0.15);
  });

  // No crook reaches the mountains.
  it.runIf(id === MAIN)('a sheep starts where the crook lets go of it, on the ground', () => {
    const arrivals = new Arrivals(strip);
    arrivals.makeRoom(strip);
    for (let slot = 0; slot < cells; slot++) {
      const { across, rise } = arrivals.spotOf(strip, slot, SHEEP);
      const [along, up, front, bulge] = arrivals.wayOf(strip, slot);
      const { along: stands } = arrivals.stand(strip, slot, SHEEP);
      expect(across + front).toBeCloseTo(-1.5, 5);
      // Clear of the spot where the next one comes down.
      expect(front, `sheep ${slot}`).toBeLessThan(-1);
      expect(landHeight(strip, stands, across) + up).toBeCloseTo(rise, 5);
      // Ahead of the middle of the bay, and there is land under it.
      expect(along).toBeGreaterThan(0.5);
      expect(along).toBeLessThan(1.3);
      expect(Math.abs(landHeight(strip, stands - along / CELL_LENGTH, -1.5) - rise), `sheep ${slot}`).toBeLessThan(0.15);
      expect(bulge).toBeGreaterThanOrEqual(0);
    }
  });
});
