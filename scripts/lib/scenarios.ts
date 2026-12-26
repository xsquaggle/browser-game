import { manifest } from '../../src/content/manifest.ts';
import { CELLS_PER_SECTION, Simulation, TICKS_PER_SECOND, hasArrived, mainStrip, nightBays, stateWith } from '../../src/sim/index.ts';
import type { Layout, Placed, SimState } from '../../src/sim/index.ts';

/** A factory to photograph: a state to start from, then time to pass. */
export interface Scenario {
  start: SimState;
  seconds: number;
}

/** Machines side by side from a bay on, each as its kind and, after a space each, its pegs and what it is fitted with. */
function row(run: string, from: number, ...machines: string[]): Placed[] {
  return machines.map((text, i) => {
    const [kind, pegs, fitting] = text.split(' ');
    return { kind: kind!, run, bay: from + i, ...(pegs && { pegs }), ...(fitting && { fitting }) };
  });
}

function scenario(seconds: number, layout: Layout): Scenario {
  const start = stateWith(layout);
  // Enough to place whatever a script wants to try.
  start.money = 1e6;
  return { start, seconds };
}

/** Works from every part of the game, for pictures and for playing by hand. */
export const scenarios: Readonly<Record<string, Scenario>> = {
  /** The first ten minutes: only the stage, and the land falls into the Pit. */
  small: scenario(55, {
    phase: 'stage',
    sectionsPerMinute: 16,
    levels: { gearing: 1, boiler: 2 },
    machines: row('stage', 0, 'crimper 11010010', 'flocker', 'flocker', 'planter 10110110'),
  }),
  /** The Undercroft is open, and the mountains run behind. */
  undercroft: scenario(100, {
    phase: 'undercroft',
    sectionsPerMinute: 24,
    machines: [
      ...row('floor', 0, 'crimper 11001100', 'flocker', 'flocker'),
      ...row('floor', 5, 'village-press 00100010', 'planter 11011101 mallet'),
      ...row('stage', 1, 'shepherd 10010000'),
    ],
    mountains: row('stage', 0, 'crimper 10110100', 'flocker 11011110'),
  }),
  /** After the splice, with land coming round again. */
  loop: scenario(200, {
    phase: 'loop',
    sectionsPerMinute: 40,
    machines: [
      ...row('stage', 0, 'crimper 11100000 plough', 'flocker', 'planter 01101011 mallet', 'shepherd 10010100 feeler'),
      ...row('floor', 1, 'flocker', 'village-press 00010001 mallet'),
      ...row('return', 1, 'shaker 10101010 felt', 'shaker 01010101 feeler'),
    ],
    mountains: row('stage', 0, 'crimper 10110100', 'flocker 11011110'),
  }),
  /** A late factory with room to build. scripts/check-playing.ts relies on which bays are free. */
  whole: scenario(160, {
    phase: 'loop',
    sectionsPerMinute: 30,
    machines: [
      ...row('stage', 1, 'flocker', 'planter 11010110', 'weather-loft 00001100'),
      ...row('floor', 1, 'crimper 11001010', 'flocker', 'flocker'),
      ...row('floor', 5, 'planter 10110101 mallet', 'village-press 01000010'),
      ...row('ceiling', 4, 'shaker 00100000'),
      ...row('return', 2, 'shaker 10010001'),
    ],
    night: 7,
    mountains: row('stage', 0, 'crimper 10110100', 'flocker 11011110'),
  }),
  /** The belt stands, with the finished station at the window. */
  arrival: { start: arrived(), seconds: 1 },
  /** The most that a player could ever fill it with. */
  large: { start: largest(), seconds: 5 },
};

function arrived(): SimState {
  const sim = new Simulation(stateWith({
    phase: 'loop',
    sectionsPerMinute: 40,
    stationParts: 6,
    machines: [
      ...row('stage', 0, 'crimper 11100000', 'flocker', 'planter 01101011', 'shepherd 10010100'),
      ...row('floor', 1, 'flocker', 'village-press 00010001'),
      ...row('return', 1, 'shaker 10101010', 'shaker 01010101'),
    ],
    mountains: row('stage', 0, 'crimper 10110100', 'flocker 11011110'),
  }));
  sim.fastForward(200 * TICKS_PER_SECOND);
  sim.dispatch({ type: 'stop' });
  while (!hasArrived(sim.state)) sim.step();
  return structuredClone(sim.state) as SimState;
}

/** The most there can ever be: both strips at full length, a machine in every bay with something fitted to it, the night carriage in the place of three of them, and hills, a tree, a house and a sheep on every cell. */
function largest(): SimState {
  const start = stateWith({ phase: 'loop', sectionsPerMinute: 54, machines: [], night: 5 });
  const kinds = {
    stage: ['crimper', 'flocker', 'planter', 'shepherd', 'village-press', 'weather-loft'],
    return: ['shaker', 'flocker', 'crimper'],
  };
  const fittings = manifest.flatMap(({ id, kind, design }) => (kind === 'fitting' ? [{ id, fits: (design as { fits: readonly string[] }).fits }] : []));
  for (const strip of start.strips) {
    for (const [run, wanted] of [['stage', kinds.stage], ['floor', kinds.stage], ['ceiling', kinds.return], ['return', kinds.return]] as const) {
      const bays = run === 'stage' ? 4 : strip.path.pieces.some((piece) => piece.id === run) ? 10 : 0;
      for (let bay = 0; bay < bays; bay++) {
        if (strip === mainStrip(start) && run === 'return' && nightBays(start.night!).includes(bay)) continue;
        const kind = wanted[bay % wanted.length]!;
        const fit = fittings.filter(({ fits }) => fits.includes(kind));
        start.machines.push({
          id: start.nextId++, kind, strip: strip.id, run, bay, given: false, fitting: fit[bay % fit.length]!.id, feels: 'clear',
          pegs: Array.from({ length: 8 }, (_, peg) => (peg + bay) % 3 > 0), charge: 8, lift: 0, struckAt: 0,
        });
      }
    }
    for (const field of ['grass', 'tree', 'house', 'sheep'] as const) strip.land[field].fill(1);
    strip.land.ground = strip.land.ground.map((_, slot) => Math.round(50 + 50 * Math.sin((slot * Math.PI) / CELLS_PER_SECTION / 2)));
  }
  return start;
}
