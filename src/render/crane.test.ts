import { Group, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MAIN, createState, stateWith } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { findBay } from './bays.ts';
import { Crane } from './crane.ts';
import type { CraneOrders } from './crane.ts';
import { worksOf } from './works.ts';

const FRAME = 1 / 60;
const RESTING: CraneOrders = { kind: null, over: null, free: true, pointed: false, away: false, watched: true };

/** A crane, and which machine it has shown on the last frame. */
function craneOver(state: ReadonlyState) {
  let shown: string | null = null;
  const at = new Matrix4();
  const crane = new Crane(new Group(), (kind, matrix) => {
    shown = kind;
    at.copy(matrix);
  });
  const run = (orders: Partial<CraneOrders>, seconds: number, now = state) => {
    for (let passed = 0; passed < seconds; passed += FRAME) {
      shown = null;
      crane.sync(now, worksOf(now), { ...RESTING, ...orders }, FRAME);
    }
    return shown;
  };
  return { crane, run, spot: () => new Vector3().setFromMatrixPosition(at) };
}

const bay = (state: ReadonlyState, index: number) => findBay(state, { strip: MAIN, run: 'stage', bay: index })!;

describe('the crane', () => {
  it('keeps the sheet on until the machine can be bought and somebody looks', () => {
    const locked = createState();
    const { run } = craneOver(locked);
    expect(run({}, 3)).toBeNull();
    // The strips stay the same ones, as in a game that goes on.
    const unlocked: ReadonlyState = { ...locked, unlocked: ['crimper'] };
    expect(run({ watched: false }, 3, unlocked)).toBeNull();
    expect(run({}, 0.5, unlocked)).toBe('crimper');
  });

  it('holds the machine in hand high over the bay it would go to', () => {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const { run, spot } = craneOver(state);
    for (const index of [0, 2]) {
      const over = bay(state, index);
      expect(run({ kind: 'planter', over }, 4)).toBe('planter');
      expect(spot().x).toBeCloseTo(over.matrix.elements[12]!, 1);
      expect(spot().y).toBeGreaterThan(over.matrix.elements[13]! + 3);
    }
  });

  it('says when it is there, which is not at once', () => {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const { crane, run } = craneOver(state);
    const [first, last] = [bay(state, 0), bay(state, 3)];
    run({ kind: 'planter', over: first }, 4);
    expect(crane.holdsOver(first, worksOf(state))).toBe(true);
    run({ kind: 'planter', over: last }, 0.1);
    expect(crane.holdsOver(last, worksOf(state))).toBe(false);
    run({ kind: 'planter', over: last }, 3);
    expect(crane.holdsOver(last, worksOf(state))).toBe(true);
  });

  it('hangs higher where a machine stands already', () => {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const { run, spot } = craneOver(state);
    const over = bay(state, 1);
    run({ kind: 'planter', over }, 4);
    const low = spot().y;
    run({ kind: 'planter', over, free: false }, 4);
    expect(spot().y).toBeGreaterThan(low + 2);
  });

  it('lets it down in the time that it names, and it lands in the middle of the bay', () => {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [{ kind: 'planter', run: 'stage', bay: 1 }] });
    const { crane, run } = craneOver(state);
    const goal = bay(state, 1);
    run({ kind: 'planter', over: goal }, 4);
    const lasts = crane.lower(7, 'planter', goal, worksOf(state));
    expect(crane.carries(8)).toBeNull();
    const last = new Vector3();
    let frames = 0;
    for (; crane.carries(7); frames++) {
      last.setFromMatrixPosition(crane.carries(7)!);
      run({}, FRAME / 2);
    }
    expect(frames * FRAME).toBeCloseTo(lasts, 1);
    expect(last.distanceTo(new Vector3().setFromMatrixPosition(goal.matrix))).toBeLessThan(1);
  });

  it('takes longer over the first of a kind', () => {
    const none = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const some = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [{ kind: 'planter', run: 'stage', bay: 1 }] });
    const [first, second] = [none, some].map((state) => {
      const { crane, run } = craneOver(state);
      run({ kind: 'planter', over: bay(state, 0) }, 4);
      return crane.lower(7, 'planter', bay(state, 0), worksOf(state));
    });
    expect(first).toBeGreaterThan(second! * 2);
  });

  it('has nothing in its hook while a scene is on', () => {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const { run } = craneOver(state);
    run({ kind: 'planter', over: bay(state, 0) }, 4);
    expect(run({ kind: 'planter', over: bay(state, 0), away: true }, 2)).toBeNull();
  });
});
