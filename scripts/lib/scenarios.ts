import { CELLS_PER_SECTION, MAX_SECTIONS, cellCount, createState, createStrip, testPath } from '../../src/sim/index.ts';
import type { Command, SimState } from '../../src/sim/index.ts';

/** A factory to photograph: a state to start from, commands to issue, then time to pass. */
export interface Scenario {
  start: SimState;
  commands: readonly Command[];
  seconds: number;
}

const machine = (bay: number, strip = 'near'): Command => ({ type: 'place', kind: 'test-machine', strip, run: 'stage', bay });

/** Three strips of the greatest length and 6,000 trees, the size the budgets are for. */
function largest(): SimState {
  const state = createState();
  const sections = (MAX_SECTIONS - 2 * 4) / 2;
  state.strips = ['near', 'far', 'farther'].map((id, i) => {
    const strip = createStrip({ id, path: testPath(i * -8, sections), speed: 4 - i, roll: 0 });
    strip.joined = true;
    const cells = cellCount(strip);
    for (let slot = 0; slot < cells; slot++) {
      strip.land.seed[slot] = (slot * 7919 + i * 104729) % 65536;
      strip.land.ground[slot] = Math.round(50 + 50 * Math.sin((slot * Math.PI) / CELLS_PER_SECTION / 2));
      strip.land.grass[slot] = 1;
      strip.land.tree[slot] = slot < 6000 / 3 ? 1 : 0;
    }
    return strip;
  });
  return state;
}

/** PLACEHOLDER factories. Replace them with real ones once there are rules. */
export const scenarios: Readonly<Record<string, Scenario>> = {
  /** An open strip, partly planted. */
  small: { start: createState(), commands: [machine(1), machine(3), machine(5, 'far')], seconds: 55 },
  /** The same strip after the splice, with land coming round again. */
  loop: {
    start: createState(),
    commands: [machine(1), { type: 'splice', strip: 'near' }, { type: 'set-speed', strip: 'near', speed: 12 }],
    seconds: 60,
  },
  large: { start: largest(), commands: Array.from({ length: 40 }, (_, i) => machine(28 + i)), seconds: 5 },
};
