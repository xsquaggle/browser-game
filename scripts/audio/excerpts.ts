/**
 * Parts of the game for people to listen to, and to measure. Most follow the real rules: the
 * game is played here first, so that everything happens when it would, whatever the numbers are today.
 */
import { ALL_PEGS, crew } from '../../src/audio/bench/pretend-factory.ts';
import type { PretendMachine } from '../../src/audio/bench/pretend-factory.ts';
import type { Moment, Ride } from '../../src/audio/bench/render.ts';
import { manifest } from '../../src/content/manifest.ts';
import { MAIN, Simulation, TICKS_PER_SECOND, canLetGo, fittingsFor, mainStrip, rollCells, writeSave } from '../../src/sim/index.ts';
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

/** The same, where every machine carries a fitting and three runs are set fast. */
export function fittedFactory(sectionsPerMinute: number): Moment {
  const { start } = scenarios['whole']!;
  const asked: Command[] = start.machines.flatMap(({ id, kind }, i): Command[] => {
    const possible = fittingsFor(start, kind);
    const fitting = possible[i % possible.length];
    return fitting ? [{ type: 'fit', machineId: id, id: fitting.id }] : [];
  });
  const game = play(start, [...asked, ...['stage', 'floor', 'return'].map((run): Command => ({ type: 'set-shaft', run, fast: true }))]);
  // Long enough for the flywheels to fill up.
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
      moments.push({ at: at + 3, cue: 'crane' });
    }
  }
  const started = game.state.tick / TICKS_PER_SECOND;
  moments.push({ at: started + 0.6, cue: 'stamp' });
  return { seconds: Math.ceil(started + 25), moments };
}

/** The bell that does not stop, then the lever. */
function splice(): Excerpt {
  const start = structuredClone(scenarios['undercroft']!.start) as SimState;
  mainStrip(start).roll = Math.round(rollCells(start) * 0.09);
  return { seconds: 55, moments: [{ at: 0, rules: writeSave(start) }, { at: 20, commands: [{ type: 'splice' }] }] };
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
    seconds: cut + 38,
    moments: [
      from,
      { at: letGo, commands: [{ type: 'let-go' }] },
      { at: letGo + 12, cue: 'glass' },
      { at: letGo + 13.5, cue: 'shears' },
      { at: cut, commands: [{ type: 'cut' }] },
      { at: cut + 2.5, cue: 'doors' },
      { at: cut + 13, rolls: RUNNING_OUT },
      { at: cut + 31, cue: 'settle' },
      { at: cut + 34, rolls: null, cue: 'lowered' },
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
  splice,
  ending,
  'last-journey': () => ({
    seconds: 78,
    moments: [{ at: 0.5, cue: 'lowered' }, { at: 3, cue: 'whistle' }, ...lastJourney(5), { at: 67, cue: 'arrival' }],
  }),
  /** One Planter with one fitting after the other. Seconds 4 to 12 feeler, 14 to 22 mallet, 24 to 34 a flywheel that fills up. */
  fittings: () => {
    const planter: PretendMachine = { kind: 'planter', pace: 2, pegs: ALL_PEGS.map((_, i) => i < 4) };
    const carrying = (fitting: string, charge = 1) => ({ machines: [{ ...planter, fitting, charge }] });
    return {
      seconds: 36,
      moments: [
        { at: 0, speed: SPEEDS[1]!, machines: [planter], volumes: { music: 0.4 } },
        { at: 2.6, cue: 'fit' },
        { at: 4, ...carrying('feeler') },
        { at: 8, cue: 'plate' },
        { at: 12.6, cue: 'fit' },
        { at: 14, ...carrying('mallet') },
        { at: 22.6, cue: 'fit' },
        ...Array.from({ length: 48 }, (_, i): Moment => ({ at: 24 + i * 0.17, ...carrying('flywheel', i + 1) })),
        { at: 34, cue: 'unfit' },
        { at: 34.5, machines: [planter] },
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
