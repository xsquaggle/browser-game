/**
 * Parts of the game for people to listen to, and to measure. Most follow the real rules: the
 * game is played here first, so that everything happens when it would, whatever the numbers are today.
 */
import { ALL_PEGS, crew } from '../../src/audio/bench/pretend-factory.ts';
import type { Moment, Ride } from '../../src/audio/bench/render.ts';
import { manifest } from '../../src/content/manifest.ts';
import { MAIN, Simulation, TICKS_PER_SECOND, canLetGo, fittingsFor, mainStrip, rollCells, stateWith, writeSave } from '../../src/sim/index.ts';
import type { Command, ReadonlyState, SimState } from '../../src/sim/index.ts';
import { scenarios } from '../lib/scenarios.ts';

export interface Excerpt {
  seconds: number;
  moments: Moment[];
}

/** The speeds that the game's gears allow, in sections a minute. */
const gearing = manifest.find(({ id }) => id === 'gearing')!.design as { fastestSectionsPerMinute: readonly number[] };
export const SPEEDS = gearing.fastestSectionsPerMinute;
export const TOP_SPEED = SPEEDS.at(-1)!;

/** A late factory at some speed: things fall, coins drop, passengers sigh. */
export function lateFactory(sectionsPerMinute: number): Moment {
  return { at: 0, rules: writeSave(scenarios['whole']!.start), commands: [{ type: 'set-speed', sectionsPerMinute }] };
}

/** A machine in every bay, with ploughs that reach over the seam of the loop, and things on every cell. */
export function fullestFactory(): Moment {
  return { at: 0, rules: writeSave(scenarios['large']!.start) };
}

/** A late factory, where every machine carries a fitting and two runs are set fast. */
export function fittedFactory(sectionsPerMinute: number): Moment {
  const { start } = scenarios['whole']!;
  const asked: Command[] = start.machines.flatMap(({ id, kind }, i): Command[] => {
    const possible = fittingsFor(start, kind);
    const fitting = possible[i % possible.length];
    return fitting ? [{ type: 'fit', machineId: id, id: fitting.id }] : [];
  });
  const game = play(start, [...asked, ...['stage', 'floor'].map((run): Command => ({ type: 'set-shaft', run, fast: true }))]);
  // Long enough for the machines to save up what they can.
  for (let tick = 0; tick < 60 * TICKS_PER_SECOND; tick++) game.step();
  return { at: 0, rules: writeSave(game.state as SimState), commands: [{ type: 'set-speed', sectionsPerMinute }] };
}

/** The same without them, on its way to the station. The brake takes hold after `lead` seconds, and `near` is when the player may let go. */
export function approach(lead: number): { from: Moment; near: number } {
  const commands: Command[] = [
    { type: 'set-speed', sectionsPerMinute: TOP_SPEED },
    ...Array.from({ length: 6 }, (): Command => ({ type: 'build-station-part' })),
    { type: 'stop' },
  ];
  const start = scenarios['whole']!.start;
  const game = play(start, commands);
  const braking = secondsUntil(game, ({ arrival }) => arrival === 'braking');
  const near = secondsUntil(game, canLetGo);
  const skip = braking - lead;
  return { from: { at: 0, rules: writeSave(start), commands, skip }, near: near - skip };
}

/** After the first minute in the game bible, by a player who does the next thing five seconds after it is offered. */
function firstMinute(): Excerpt {
  const game = new Simulation();
  const moments: Moment[] = [{ at: 0, rules: 'new game', inside: 1 }, { at: 8, inside: 0.5 }, { at: 8.5, inside: 0 }];
  const toPlace = new Map<number, { kind: string; bay: number }>();
  const firstBay = 2;
  for (let tick = 0; !game.state.locomotive; tick++) {
    const at = tick / TICKS_PER_SECOND;
    if (at > 180) throw new Error('Three minutes of cranking did not start the locomotive');
    const commands: Command[] = [];
    if (at >= 3 && tick % (1.5 * TICKS_PER_SECOND) === 0) {
      commands.push({ type: 'crank' });
      moments.push({ at, cue: 'crank' });
    }
    const placing = toPlace.get(tick);
    if (placing) commands.push({ type: 'place', strip: MAIN, run: 'stage', ...placing });
    for (const command of commands) must(game, command);
    if (commands.length > 0) moments.push({ at, commands });
    game.step();
    for (const event of game.takeEvents()) {
      if (event.type !== 'unlocked') continue;
      toPlace.set(tick + 5 * TICKS_PER_SECOND, { kind: event.id, bay: firstBay + toPlace.size });
    }
  }
  const started = game.state.tick / TICKS_PER_SECOND;
  moments.push({ at: started + 0.6, cue: 'stamp' });
  return { seconds: Math.ceil(started + 25), moments };
}

/** The bell that does not stop, then the lever at second 20. The times are those of the scene in `src/render/scenes`. */
function splice(): Excerpt {
  const start = structuredClone(scenarios['undercroft']!.start) as SimState;
  mainStrip(start).roll = Math.round(rollCells(start) * 0.09);
  const lever = 20;
  return {
    seconds: 65,
    moments: [
      { at: 0, rules: writeSave(start) },
      { at: lever, commands: [{ type: 'splice' }], still: true },
      ...at(lever, [['points', 0], ['roll-down', 0.55], ['rails-up', 1.5], ['loose-end', 2.4], ['trolley', 3.8], ['ends-meet', 6.5], ['splice', 7.8]]),
      { at: lever + 10.1, still: false },
    ],
  };
}

/** Big things that are bought: a carriage at second 3, the Undercroft at 12, and the mountains, of which only the picture is heard, at 26. */
function arrivals(): Excerpt {
  const start = stateWith({
    phase: 'stage', sectionsPerMinute: 16, levels: { gearing: 1, boiler: 2 },
    machines: [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '11010010' }, { kind: 'flocker', run: 'stage', bay: 1 }, { kind: 'planter', run: 'stage', bay: 3, pegs: '10110110' }],
  });
  start.money = 1e6;
  const [carriage, undercroft, mountains] = [3, 12, 26];
  return {
    seconds: 36,
    moments: [
      { at: 0, rules: writeSave(start) },
      { at: carriage, commands: [{ type: 'upgrade', id: 'carriage' }] },
      ...at(carriage, [['carriage-down', 0.3], ['coupled', 2.9], ['unhooked', 3.5]]),
      { at: undercroft, commands: [{ type: 'unlock', id: 'undercroft' }] },
      ...at(undercroft, Array.from({ length: 20 }, (_, bay) => ['bay-light', 4.6 + bay / 10] as const)),
      ...at(mountains, [['mountains-down', 0.2], ['mountains-stand', 4.3]]),
    ],
  };
}

/** The land running out over the floor, and the train that then really leaves. As staged in `src/render/scenes/ending`. */
const RUNNING_OUT: Ride = { on: 'works', legs: [[3, 6], [5, 20], [5, 20], [4.4, 6], [2, 0]] };
export const CROSSING: Ride = { on: 'rails', legs: [[17.78, 7.2], [32.22, 7.2], [6.67, 0]] };

/** Into the station, the cut, and the works backwards. */
function ending(): Excerpt {
  const { from, near } = approach(8);
  const letGo = near + 3;
  const cut = letGo + 18;
  return {
    seconds: cut + 40,
    moments: [
      from,
      { at: letGo, commands: [{ type: 'let-go' }] },
      { at: letGo + 12, cue: 'glass' },
      { at: letGo + 13.5, cue: 'shears' },
      { at: cut, commands: [{ type: 'cut' }] },
      { at: cut + 3.8, cue: 'doors' },
      { at: cut + 14.4, rolls: RUNNING_OUT },
      { at: cut + 32.5, cue: 'settle' },
      { at: cut + 35.2, rolls: null, cue: 'chains' },
      { at: cut + 36.8, cue: 'lowered' },
    ],
  };
}

/** From the whistle to the next station. The train sets off at `start`. */
export function lastJourney(start: number): Moment[] {
  const on = (after: number, moment: Omit<Moment, 'at'>): Moment => ({ at: start + after, ...moment });
  return [
    { at: 0, speed: 0, spliced: true },
    on(0, { rolls: CROSSING, cue: 'train' }),
    on(11.5, { cue: 'coupled' }),
    on(15.7, { cue: 'coupled' }),
    on(17.8, { outdoors: 0.3 }),
    on(18.6, { outdoors: 0.7 }),
    on(19.4, { outdoors: 1 }),
    on(50, { cue: 'brakes' }),
    on(51, { outdoors: 0.6 }),
    on(52, { outdoors: 0 }),
  ];
}

export const EXCERPTS: Readonly<Record<string, () => Excerpt>> = {
  'first-minute': firstMinute,
  /** One kind of machine after the other joins the band. */
  growing: () => ({
    seconds: 64,
    moments: Array.from({ length: 8 }, (_, i) => ({ at: i * 8, speed: SPEEDS[2]!, machines: crew(i) })),
  }),
  'full-factory': () => ({
    seconds: 60,
    moments: [lateFactory(TOP_SPEED), { at: 34, inside: 1 }, { at: 44, inside: 0 }],
  }),
  /** From the shed to a seat among the sleepers, and out again. */
  'night-seat': () => ({
    seconds: 44,
    moments: [
      lateFactory(36),
      { at: 0, seat: null }, { at: 6, inside: 0.4 }, { at: 6.4, inside: 1 }, { at: 6.8, seat: 'night' },
      { at: 38, seat: null }, { at: 38.6, inside: 0.5 }, { at: 39, inside: 0 },
    ],
  }),
  arrivals,
  splice,
  ending,
  'last-journey': () => ({
    seconds: 78,
    moments: [{ at: 0.5, cue: 'lowered' }, { at: 3, cue: 'whistle' }, ...lastJourney(5), { at: 67, cue: 'arrival' }],
  }),
  /** One machine after the other gets a fitting: at second 4 a feeler, 14 a mallet, 28 felt. Then a late factory at 38 with ploughs in it. */
  fittings: () => {
    const machine = (kind: string, pace: number, fitting?: string) => ({
      machines: [{ kind, pace, pegs: ALL_PEGS.map((_, i) => i < 4), ...(fitting !== undefined && { fitting }) }],
    });
    return {
      seconds: 56,
      moments: [
        { at: 0, speed: SPEEDS[1]!, ...machine('planter', 2), volumes: { music: 0.4 } },
        { at: 2.6, cue: 'fit' },
        { at: 4, ...machine('planter', 2, 'feeler') },
        { at: 8, cue: 'plate' },
        { at: 12.6, cue: 'fit' },
        { at: 14, ...machine('planter', 2, 'mallet') },
        { at: 21, ...machine('shaker', 4) },
        { at: 26.6, cue: 'fit' },
        { at: 28, ...machine('shaker', 4, 'felt') },
        { ...fittedFactory(SPEEDS[2]!), at: 38 },
      ],
    };
  },
  /** A small factory: a bigger boiler at second 4, a run set fast at 10 and slow again at 22. */
  power: () => {
    const start = structuredClone(scenarios['undercroft']!.start) as SimState;
    start.money = 1e6;
    start.levels.boiler = 2;
    start.levels.shafts = 1;
    const stage = (fast: boolean): Command[] => [{ type: 'set-shaft', run: 'stage', fast }];
    return {
      seconds: 30,
      moments: [
        { at: 0, rules: writeSave(start), commands: [{ type: 'set-speed', sectionsPerMinute: 24 }] },
        { at: 4, commands: [{ type: 'upgrade', id: 'boiler' }] },
        { at: 10, commands: stage(true) },
        { at: 22, commands: stage(false) },
      ],
    };
  },
  'speeding-up': () => ({
    seconds: SPEEDS.length * 9,
    moments: SPEEDS.map((speed, i) => ({ at: i * 9, speed, ...(i === 0 ? { machines: crew(10), undercroft: true } : {}) })),
  }),
};

/** What a scene calls, so many seconds after its start. */
function at(start: number, cues: readonly (readonly [cue: string, after: number])[]): Moment[] {
  return cues.map(([cue, after]) => ({ at: start + after, cue }));
}

function play(start: SimState, commands: readonly Command[]): Simulation {
  const game = new Simulation(structuredClone(start));
  for (const command of commands) must(game, command);
  return game;
}

function must(game: Simulation, command: Command): void {
  const result = game.dispatch(command);
  if (!result.ok) throw new Error(`${JSON.stringify(command)}: ${result.reason}`);
}

function secondsUntil(game: Simulation, reached: (state: ReadonlyState) => boolean): number {
  const limit = 10 * 60 * TICKS_PER_SECOND;
  while (!reached(game.state)) {
    if (game.state.tick > limit) throw new Error('Ten minutes went by and it did not happen');
    game.step();
  }
  return game.state.tick / TICKS_PER_SECOND;
}
