import { beforeAll, describe, expect, it } from 'vitest';
import { Simulation, TICKS_PER_SECOND, createState } from '../../sim/index.ts';
import type { Command, SimEvent } from '../../sim/index.ts';
import { Chatter } from './chatter.ts';
import type { Remark } from './chatter.ts';
import { CONDITIONS, holding } from './conditions.ts';
import type { Condition } from './conditions.ts';
import { Hearing } from './hearing.ts';

/** Plays the game on its real rules, with money to spend, and writes down what passengers think and say. */
class Journey {
  readonly held = new Set<Condition>();
  readonly said: (Remark & { at: number })[] = [];
  seconds = 0;
  readonly #hearing = new Hearing();
  readonly #chatter = new Chatter(() => 0.5);
  readonly #sim: Simulation;

  constructor() {
    const state = createState(1);
    state.money = 1e9;
    // Long enough for a player this clumsy.
    state.strips[0]!.roll = 6000;
    this.#sim = new Simulation(state);
  }

  get state() {
    return this.#sim.state;
  }

  do(...commands: Command[]): this {
    for (const command of commands) {
      const result = this.#sim.dispatch(command);
      if (!result.ok) throw new Error(`${JSON.stringify(command)}: ${result.reason}`);
    }
    return this;
  }

  /** Places a machine and returns its id. */
  place(kind: string, run: string, bay: number, pegs = '11111111', strip = 'near'): number {
    const id = this.state.nextId;
    this.do({ type: 'place', kind, strip, run, bay });
    if (pegs !== '11111111') this.do(setPegs(id, pegs));
    return id;
  }

  ride(seconds: number): this {
    for (let tick = 0; tick < seconds * TICKS_PER_SECOND; tick++) {
      this.#sim.step();
      this.#listen(this.#sim.takeEvents(), 1 / TICKS_PER_SECOND);
    }
    return this;
  }

  /** The night carriage is not on sale yet, so it is hung by hand. Once it is, this is `unlock('night-carriage')`. */
  hangNightCarriage(bay: number): this {
    Object.assign(this.state, { night: bay });
    this.#listen([{ type: 'unlocked', id: 'night-carriage' }], 0);
    return this;
  }

  #listen(events: readonly SimEvent[], seconds: number): void {
    this.seconds += seconds;
    this.#chatter.wait(seconds);
    this.#hearing.hear(this.state, events, seconds, (outlook, notice) => {
      for (const condition of holding(outlook, notice)) this.held.add(condition);
      const remark = this.#chatter.notice(outlook, notice);
      if (remark) this.said.push({ ...remark, at: this.seconds });
    });
  }

  /** Until the land that is now under the first machines has passed the window. */
  letLandPass(): this {
    return this.ride(Math.ceil((40 * 60) / this.state.regulator));
  }
}

const speed = (sectionsPerMinute: number): Command => ({ type: 'set-speed', sectionsPerMinute });
const unlock = (id: string): Command => ({ type: 'unlock', id });
const upgrade = (id: string, times = 1): Command[] => Array.from({ length: times }, () => ({ type: 'upgrade', id }));
const scrap = (...ids: number[]): Command[] => ids.map((machineId) => ({ type: 'remove', machineId }));
const setPegs = (machineId: number, pegs: string): Command =>
  ({ type: 'set-pegs', machineId, pegs: [...pegs].map((peg) => peg === '1') });

/** A first run, by a player who makes every mistake there is. */
function play(): Journey {
  const j = new Journey();
  const crank = (turns: number) => {
    for (let i = 0; i < turns && !j.state.locomotive; i++) j.do({ type: 'crank' }).ride(1);
  };
  const [all, none] = ['11111111', '00000000'];
  // Nobody touches the crank, then bare ground, a bare hill, and grass.
  j.ride(45);
  crank(30);
  const crimper = j.place('crimper', 'stage', 0);
  crank(50);
  const flocker = j.place('flocker', 'stage', 1);
  crank(100);
  // The same green hill, until somebody yawns.
  j.do(unlock('shepherd')).ride(120);
  j.do(unlock('peg-drums'), unlock('planter'), unlock('undercroft'), unlock('village-press'));
  j.do(...upgrade('gearing', 2), ...upgrade('boiler', 4), ...upgrade('carriage', 2));
  // Too fast for one of each, then slow again.
  j.do(speed(36)).letLandPass().ride(60);
  j.do(speed(10)).ride(120);
  // Everything on the floor run from here on, with time to hold.
  j.do({ type: 'move', machineId: crimper, strip: 'near', run: 'floor', bay: 0 });
  j.do({ type: 'move', machineId: flocker, strip: 'near', run: 'floor', bay: 1 });
  const press = j.place('village-press', 'floor', 2, all);
  const planter = j.place('planter', 'floor', 3, all);
  const shepherd = j.place('shepherd', 'floor', 4, all);
  /** Hills, houses, trees and sheep, by section. */
  const compose = (hill: string, houses: string, trees: string, sheep: string) =>
    j.do(setPegs(crimper, hill), setPegs(press, houses), setPegs(planter, trees), setPegs(shepherd, sheep)).letLandPass();
  j.do(speed(16));
  compose('01010100', '00000001', '00110010', '00001110');
  compose('01000000', '01010100', '00000100', '00010000');
  // One scene for miles, each in turn.
  for (const hill of [none, all]) {
    for (const [houses, trees, sheep] of [[none, none, none], [none, all, none], [none, none, all], [all, none, none]] as const) {
      compose(hill, houses, trees, sheep);
    }
  }
  compose(none, none, all, all);
  compose(none, all, none, all);
  compose(none, all, all, none);
  compose(all, all, all, all);
  // Mountains as they came, and then with grass.
  j.do(unlock('mountain-strip'), speed(36)).ride(120);
  j.place('crimper', 'stage', 0, all, 'far');
  j.place('flocker', 'stage', 3, all, 'far');
  while (!j.state.strips[0]!.joined) j.ride(10);
  // The night carriage: first where it sees what the window saw, then behind machines that change it on its way.
  j.hangNightCarriage(8).ride(400);
  // Snow over sheep, then a loop in which everything is shaken off and made again as something else.
  j.do(unlock('night-carriage'), unlock('weather-loft'));
  const loft = j.place('weather-loft', 'stage', 0, all);
  j.do(...upgrade('shafts'), { type: 'set-shaft', run: 'stage', fast: true });
  j.do(speed(16)).ride(240).do(...scrap(loft), speed(36));
  const shakers = [j.place('shaker', 'return', 5, all), j.place('shaker', 'return', 3, all)];
  j.do({ type: 'hang-night', bay: 1 });
  compose(all, none, all, none);
  compose(all, none, all, none);
  compose(none, all, none, all);
  compose(none, all, none, all);
  compose(all, none, all, none);
  compose(none, none, none, all);
  compose(none, none, none, none);
  compose(none, none, none, none);
  compose(none, none, all, none);
  compose(none, none, all, none);
  // Slowly, so that houses hold. Then nothing shakes them off any more, but a plough comes.
  j.do(speed(16));
  compose(none, all, none, none);
  compose(none, all, none, none);
  j.do(...scrap(...shakers), { type: 'fit', machineId: crimper, id: 'plough' });
  compose(all, none, none, none);
  compose(all, none, none, none);
  j.do({ type: 'time-away', seconds: 3600 }).ride(1);
  // As fast as it goes, with everything at the edge.
  j.do(...scrap(shepherd, planter, press), ...upgrade('gearing'), speed(54));
  j.place('shepherd', 'stage', 3, all);
  j.place('planter', 'stage', 2, all);
  j.place('village-press', 'stage', 1, all);
  j.ride(200);
  // A station, one part each lap.
  for (let part = 1; part <= 6; part++) j.do({ type: 'build-station-part' }).ride(150);
  return j;
}

describe('a whole journey', () => {
  let journey: Journey;
  beforeAll(() => {
    journey = play();
  });

  it('makes every condition true at least once', () => {
    expect(CONDITIONS.filter((condition) => !journey.held.has(condition))).toEqual([]);
  });

  it('leaves the passengers room to look out of the window', () => {
    const { said, seconds } = journey;
    expect(said.length / (seconds / 60)).toBeLessThan(5);
    for (const [i, remark] of said.slice(1).entries()) {
      expect(remark.at - said[i]!.at).toBeGreaterThan(said[i]!.seconds);
    }
  });

  it('starts with the crank, the first movement, the first hill and the first green one', () => {
    const opening = journey.said.map(({ condition }) => condition);
    const moments: Condition[] = ['not-moving', 'we-are-off', 'first-hill', 'first-downs'];
    const at = moments.map((condition) => opening.indexOf(condition));
    expect(at).not.toContain(-1);
    expect(at).toEqual(at.toSorted((a, b) => a - b));
  });
});
