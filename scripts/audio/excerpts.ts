/**
 * Parts of the game for people to listen to, and to measure. Most follow the real rules: the
 * game is played here first, so that everything happens when it would, whatever the numbers are today.
 */
import { crew } from '../../src/audio/bench/pretend-factory.ts';
import type { Moment } from '../../src/audio/bench/render.ts';
import { manifest } from '../../src/content/manifest.ts';
import { MAIN, Simulation, TICKS_PER_SECOND, canLetGo, mainStrip, rollCells, writeSave } from '../../src/sim/index.ts';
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

/** The same, on its way to the station. The brake takes hold after `lead` seconds, and `near` is when the player may let go. */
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

function ending(): Excerpt {
  const { from, near } = approach(8);
  const letGo = near + 3;
  const last = (after: number, cue: string): Moment => ({ at: letGo + after, cue });
  return {
    seconds: letGo + 62,
    moments: [
      from,
      { at: letGo, commands: [{ type: 'let-go' }] },
      last(12, 'glass'),
      last(14, 'shears'),
      { at: letGo + 18, commands: [{ type: 'cut' }] },
      last(21, 'doors'),
      last(27, 'settle'),
      last(32, 'train'),
      last(41, 'whistle'),
      last(46, 'arrival'),
    ],
  };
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
