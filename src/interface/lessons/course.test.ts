import { describe, expect, it } from 'vitest';
import { MAIN, Simulation, TICKS_PER_SECOND, createState, mainStrip, nextUnlock, stateWith } from '../../sim/index.ts';
import type { Layout, SimState } from '../../sim/index.ts';
import { Journal } from '../journal.ts';
import { Course, alike, placeOfSection, secondsToWindow, windowPlace } from './course.ts';
import type { Card, Situation } from './course.ts';
import { Later } from './later.ts';

const STEP = 1 / TICKS_PER_SECOND;

/** A player in front of the lessons. What they see is as it is in the game, or is said by the test. */
function shift(state: SimState = createState(3), done: string[] = []) {
  const simulation = new Simulation(state);
  const journal = new Journal();
  const course = new Course(done);
  const later = new Later(done);
  const sees: Omit<Situation, 'state' | 'journal'> = { place: 'shed', bay: null, inHand: null, hasReadTicket: false };
  let look = sees;
  const seen: string[] = [];
  const turn = (what: Course | Later, change?: Partial<typeof sees>): Card | null => {
    look = { ...look, ...change };
    if (!simulation.state.locomotive) simulation.dispatch({ type: 'crank' });
    simulation.step();
    journal.update(simulation.state, simulation.takeEvents());
    const card = what.update({ ...look, state: simulation.state, journal }, STEP);
    if (card && seen.at(-1) !== card.id) seen.push(card.id);
    return card;
  };
  return {
    simulation, course, later, seen,
    /** Plays for so long, or until this card comes up. */
    play(seconds: number, change?: Partial<typeof sees>, until?: string, what: Course | Later = course): Card | null {
      let card = turn(what, change);
      for (let i = 1; i < seconds * TICKS_PER_SECOND && card?.id !== until; i++) card = turn(what);
      return card;
    },
    takeOut(machineId: number, ...out: number[]) {
      const pegs = simulation.state.machines.find(({ id }) => id === machineId)!.pegs.map((on, peg) => on && !out.includes(peg));
      expect(simulation.dispatch({ type: 'set-pegs', machineId, pegs }).ok).toBe(true);
    },
    place(kind: string, bay: number, run = 'stage') {
      expect(simulation.dispatch({ type: 'place', kind, strip: MAIN, run, bay }).ok).toBe(true);
    },
  };
}

const DONE = ['crank', 'crimper', 'flocker', 'follow', 'ticket', 'seat', 'shepherd', 'drums', 'peg', 'turns', 'change', 'rest'];
const works: Layout = {
  phase: 'stage', sectionsPerMinute: 14, levels: {},
  machines: [{ kind: 'crimper', run: 'stage', bay: 0 }, { kind: 'flocker', run: 'stage', bay: 1 }, { kind: 'shepherd', run: 'stage', bay: 2 }],
};

/** The same works, before more than this was unveiled. */
function withOnly(state: SimState, ...unlocked: string[]): SimState {
  state.unlocked = unlocked;
  state.money = 0;
  return state;
}

describe('the first shift', () => {
  it('is taught one thing at a time, and ends with nothing more to say', () => {
    const { simulation, course, seen, play, place, takeOut } = shift();
    const { state } = simulation;
    expect(new Course([]).update({ state, journal: new Journal(), place: 'carriage', bay: null, inHand: null, hasReadTicket: false }, STEP))
      .toMatchObject({ id: 'crank', target: { on: 'crank' } });
    play(3, { place: 'carriage' });
    expect(course.count).toBe(1);
    play(9, { place: 'shed' });
    // The crane holds it out, and the first line has been read by then.
    expect(play(1, { bay: 0 })).toMatchObject({ id: 'crimper', target: { on: 'bay', bay: 0 } });
    while (state.money < 10) play(1);
    place('crimper', 0);
    expect(play(1, { bay: null })?.id).toBe('hills');
    while (state.money < 16) play(1);
    expect(play(1, { bay: 1 })?.id).toBe('flocker');
    place('flocker', 1);

    expect(play(10, { bay: null }, 'follow')).toMatchObject({ target: { on: 'land' } });
    expect(play(90, {}, 'ticket')).toMatchObject({ target: { on: 'ticket' } });
    expect(state.locomotive).toBe(true);
    expect(play(1, { hasReadTicket: true })?.id).toBe('seat');
    expect(play(1, { hasReadTicket: false, place: 'carriage' })).toMatchObject({ id: 'back', idle: true });

    expect(play(200, { place: 'shed' }, 'fetch')).toMatchObject({ target: { on: 'sheet' } });
    simulation.dispatch({ type: 'unlock', id: nextUnlock(state)!.id });
    expect(play(200, {}, 'shepherd')).toMatchObject({ target: { on: 'rack' } });
    expect(play(1, { inHand: 'shepherd' })).toMatchObject({ id: 'shepherd', target: { on: 'bay', bay: 2 } });
    place('shepherd', 2);

    expect(play(60, { inHand: null }, 'repeat')).toMatchObject({ target: { on: 'ticket' } });
    expect(play(200, {}, 'drums')).toMatchObject({ target: { on: 'sheet' } });
    simulation.dispatch({ type: 'unlock', id: 'peg-drums' });
    const crimper = state.machines[0]!.id;
    expect(play(1)).toMatchObject({ id: 'peg', target: { on: 'peg', machine: crimper } });
    takeOut(crimper, 0);
    expect(play(1)).toMatchObject({ id: 'turns', values: { n: 6 } });
    takeOut(crimper, 2, 4, 6);

    expect(play(1)).toMatchObject({ id: 'change', target: { on: 'land' } });
    expect(course.count).toBe(Course.LESSONS);
    expect(play(90, {}, 'rest')?.idle).toBe(true);
    expect(play(20)).toBeNull();
    expect(course.isOver).toBe(true);
    expect(seen).toEqual(['crank', 'works', 'crimper', 'hills', 'flocker', 'follow', 'ticket', 'seat', 'back', 'save', 'fetch', 'save', 'shepherd', 'repeat', 'drums', 'peg', 'turns', 'change', 'rest']);
  });

  it('never holds back a player who is ahead of it', () => {
    const { course, play } = shift(withOnly(stateWith(works), 'crimper', 'flocker', 'shepherd', 'peg-drums'));
    expect(play(1)?.id).toBe('peg');
    expect([...course.done]).toEqual(DONE.slice(0, 8));
  });

  it('goes on after a reload where it was', () => {
    const state = withOnly(stateWith(works), 'crimper', 'flocker', 'shepherd');
    const { play } = shift(state, DONE.slice(0, 7));
    // Nothing has passed the window twice yet, so there is nothing to show.
    expect(play(1)).toBeNull();
    state.money = 5000;
    expect(play(1)?.id).toBe('drums');
  });

  it('has nothing to say in works that are past it', () => {
    const { course, play } = shift(stateWith({ ...works, phase: 'undercroft', levels: { boiler: 1 } }));
    // Reading a ticket and taking a seat leave no trace in the works, but whoever has a cellar knows both.
    expect(play(2)).toBeNull();
    expect(course.isOver).toBe(true);
  });
});

describe('what the lessons go by', () => {
  it('counts the views that are the same as the one before, all the way round', () => {
    const state = stateWith({ ...works, machines: [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '10101010' }, { kind: 'flocker', run: 'stage', bay: 1 }] });
    expect(alike(state)).toBe(0);
    state.machines[0]!.pegs = [...'11101010'].map((peg) => peg === '1');
    expect(alike(state)).toBe(2);
    state.machines[0]!.pegs = [...'01111110'].map((peg) => peg === '1');
    // The last and the first are neighbours.
    expect(alike(state)).toBe(6);
  });

  it('knows when a section will have passed the window', () => {
    const state = stateWith(works);
    const simulation = new Simulation(state);
    simulation.step();
    const section = Math.floor((mainStrip(state).steps - 20) / 8);
    const seconds = secondsToWindow(state, section);
    expect(seconds).toBeGreaterThan(5);
    let ticks = 0;
    for (; placeOfSection(state, section) < windowPlace(state) + 4; ticks++) simulation.step();
    expect(Math.abs(ticks / TICKS_PER_SECOND - seconds)).toBeLessThan(1.5);
  });
});

describe('the later notes', () => {
  const four: Layout = {
    phase: 'stage', sectionsPerMinute: 16, levels: {},
    machines: [...works.machines, { kind: 'planter', run: 'stage', bay: 3 }],
  };
  const upstairs = () => withOnly(stateWith(four), 'crimper', 'flocker', 'shepherd', 'planter', 'peg-drums');

  it('come up once each, when they matter', () => {
    const state = upstairs();
    const { later, play } = shift(state, [...DONE, 'slow']);
    // Hills, sheep and trees on every section, and all the steam in use.
    expect(play(120, {}, 'steam', later)?.target).toEqual({ on: 'boiler' });
    expect(play(120, {}, 'muddle', later)?.target).toMatchObject({ on: 'ticket' });
    for (const machine of state.machines.slice(2)) machine.pegs.fill(false);
    expect(play(1, {}, undefined, later)).toBeNull();
    for (const machine of state.machines.slice(2)) machine.pegs.fill(true);
    expect(play(60, {}, undefined, later)).toBeNull();
    expect(later.done).toEqual(new Set(['slow', 'muddle', 'steam']));
  });

  it('name the machine that cannot keep up, until something is done about it', () => {
    const { later, play, takeOut } = shift(upstairs(), [...DONE, 'steam', 'muddle']);
    const card = play(120, {}, 'slow', later);
    expect(card?.target).toMatchObject({ on: 'machine' });
    const { machine: machineId } = card!.target as { machine: number };
    takeOut(machineId, 0);
    expect(play(1, {}, undefined, later)).toBeNull();
    expect(later.done.has('slow')).toBe(true);
  });

  it('say nothing in the carriage', () => {
    const { later, play } = shift(upstairs(), DONE);
    expect(play(60, { place: 'carriage' }, 'steam', later)).toBeNull();
  });
});
