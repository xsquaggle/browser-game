/**
 * Checks everything about the sound that can be measured. Nobody hears it here, so a
 * pass says that sounds load, play, land on the beat and keep to their levels. It does
 * not say that they are pleasant.
 *
 *   npm run check:audio
 *   npm run check:audio -- --only beat        only the checks with this in their name
 *   npm run check:audio -- --save <folder>    also writes a few minutes of play as WAV files
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
// Brings in the type of window.soundChecks.
import type {} from '../src/audio/bench/bench.ts';
import { ALL_PEGS, crew, fitted } from '../src/audio/bench/pretend-factory.ts';
import type { PretendMachine } from '../src/audio/bench/pretend-factory.ts';
import type { Moment } from '../src/audio/bench/render.ts';
import { sound as mallet } from '../src/audio/sounds/mallet.sound.ts';
import { sound as shaker } from '../src/audio/sounds/shaker.sound.ts';
import { manifest } from '../src/content/manifest.ts';
import { CELLS_PER_SECTION, TICKS_PER_SECOND } from '../src/sim/index.ts';
import { collectProblems, launchBrowser } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';
import { EXCERPTS, SPEEDS, TOP_SPEED, approach, fittedFactory, fullestFactory, lastJourney, lateFactory } from './audio/excerpts.ts';
import { recipes } from './audio/recipes.ts';

const { values: options } = parseArgs({ options: { save: { type: 'string' }, only: { type: 'string' } } });

/** The whole mix, in LUFS. A lone music box may be quiet, a full factory may not be deafening. */
const LOUDNESS = { alone: [-34, -20], full: [-23, -15] } as const;
/** Above this many decibels below full scale the ceiling in the mixer starts to bend the sound. */
const HEADROOM = -2.5;
const MAX_BYTES = 1_600_000;
/**
 * Seconds from the moment the simulation reaches a cell to the sound of it: the strip is
 * drawn one tick behind, sound follows the picture by LAG in soundscape.ts, and the
 * limiter looks six milliseconds ahead.
 */
const DELAY = 1 / TICKS_PER_SECOND + 0.035 + 0.006;

/** Cells that a Shaker covers in a second, on a slow shaft. */
const SHAKER_PACE = ((manifest.find(({ id }) => id === 'shaker')!.design as { paceSectionsPerMinute: number }).paceSectionsPerMinute * CELLS_PER_SECTION) / 60;

const full: Partial<Moment> = { machines: crew(20), locomotive: true, undercroft: true, spliced: true, mountains: true };
const quiet = { music: 0, ambience: 0 } as const;

const failures: string[] = [];
const fail = (text: string) => failures.push(text);
const db = (value: number) => value.toFixed(1);

/** Checks that do not depend on each other. Each gets a page to itself. */
const checks: readonly [name: string, run: (page: Page) => Promise<string>][] = [
  ['files', async (page) => {
    const recordings = await page.evaluate(() => window.soundChecks!.recordings());
    const { wanted, present, cues, machines, instruments } = await page.evaluate(() => window.soundChecks!.names());
    for (const name of wanted) if (!present.includes(name)) fail(`the recording "${name}" is used but does not exist`);
    for (const name of present) {
      if (!recipes.some((recipe) => recipe.name === name)) fail(`"${name}" has no recipe, so nobody could make it again`);
    }
    for (const { name, take, seconds, peak, loudness, start } of recordings) {
      const label = `${name} ${take}`;
      const role = recipes.find((recipe) => recipe.name === name)?.role;
      if (peak > -0.5) fail(`${label} peaks at ${db(peak)} dB`);
      if (peak < -26 || loudness < -45) fail(`${label} is almost silent: peak ${db(peak)} dB, ${db(loudness)} LUFS`);
      if (role === 'blow' && start > 0.01) fail(`${label} lands ${(start * 1000).toFixed(0)} ms late`);
      if (seconds > 15) fail(`${label} lasts ${seconds.toFixed(1)} s`);
    }
    const folder = join(ROOT, 'src/audio/recordings');
    const bytes = readdirSync(folder).reduce((sum, file) => sum + statSync(join(folder, file)).size, 0);
    if (bytes > MAX_BYTES) fail(`recordings take ${bytes} bytes, the limit is ${MAX_BYTES}`);
    return `${recordings.length} takes of ${present.length} recordings, ${(bytes / 1e6).toFixed(2)} MB, ${instruments.length} instruments, ${machines.length} machines, ${cues.length} cues`;
  }],

  ['every cue is heard', async (page) => {
    const { cues } = await page.evaluate(() => window.soundChecks!.names());
    const heard: string[] = [];
    for (const cue of cues) {
      const { peak } = await measure(page, 4, [{ at: 0.1, cue, inside: 0.5, volumes: { ambience: 0 } }]);
      heard.push(`${cue} ${db(peak)}`);
      if (peak < -40) fail(`the cue "${cue}" can hardly be heard: ${db(peak)} dB`);
      if (peak > HEADROOM) fail(`the cue "${cue}" is too loud: ${db(peak)} dB`);
    }
    return heard.join(', ');
  }],

  ['every machine is heard', async (page) => {
    const heard: string[] = [];
    const empty: Moment[] = [{ at: 0, speed: 60, volumes: quiet }];
    const belt = await measure(page, 5, empty);
    for (const machine of crew(7)) {
      const { peak, loudness } = await measure(page, 5, [{ ...empty[0]!, machines: [machine] }], empty);
      heard.push(`${machine.kind} ${db(loudness)} LUFS and ${db(peak)} dB`);
      if (loudness < belt.loudness - 5) fail(`${machine.kind} is lost in the noise of the belt: ${db(loudness)} LUFS against ${db(belt.loudness)} LUFS`);
      if (peak > -5) fail(`${machine.kind} is too loud by itself: ${db(peak)} dB`);
    }
    const engine = await measure(page, 5, [{ ...empty[0]!, locomotive: true }], empty);
    if (engine.peak < belt.peak - 10 || engine.loudness > belt.loudness + 1) fail(`the locomotive does not sit under the machines: ${db(engine.loudness)} LUFS and ${db(engine.peak)} dB`);
    return `${heard.join(', ')}. The locomotive: ${db(engine.loudness)} LUFS and ${db(engine.peak)} dB. The belt: ${db(belt.loudness)} LUFS and ${db(belt.peak)} dB`;
  }],

  ['every fitting is heard', async (page) => {
    const heard: string[] = [];
    // Half of the pegs are off, so that a feeler has something to hold back.
    const planter: PretendMachine = { kind: 'planter', pace: 1, pegs: ALL_PEGS.map((_, i) => i < 4) };
    const works = (machines: PretendMachine[]): Moment[] => [{ at: 0, speed: 60, volumes: quiet, machines }];
    const belt = await measure(page, 5, works([]));
    const shaker: PretendMachine = { kind: 'shaker', pace: 4, pegs: ALL_PEGS };
    const [bare, padded] = [await measure(page, 5, works([shaker]), works([])), await measure(page, 5, works([{ ...shaker, fitting: 'felt' }]), works([]))];
    heard.push(`felt ${db(padded.loudness)} LUFS and ${db(padded.peak)} dB in place of ${db(bare.loudness)} and ${db(bare.peak)}`);
    if (padded.loudness > bare.loudness - 1 || padded.peak < belt.peak - 12) fail('felt does not make a Shaker softer, or makes it silent');
    for (const fitting of ['feeler', 'mallet']) {
      const { peak, loudness } = await measure(page, 5, works([{ ...planter, fitting }]), works([planter]));
      heard.push(`${fitting} ${db(loudness)} LUFS and ${db(peak)} dB`);
      // Clacks are far apart, so their peaks say more than their loudness.
      if (peak < belt.peak - 12) fail(`the ${fitting} is lost in the noise of the belt: ${db(peak)} dB against ${db(belt.peak)} dB`);
      if (loudness > belt.loudness) fail(`the ${fitting} is too loud for a part of a machine: ${db(loudness)} LUFS against ${db(belt.loudness)} LUFS`);
    }
    return `${heard.join(', ')}. The belt: ${db(belt.loudness)} LUFS and ${db(belt.peak)} dB`;
  }],

  ['fittings in a full factory', async (page) => {
    const heard: string[] = [];
    const machines = fitted(full.machines!);
    for (const speed of [SPEEDS[1]!, TOP_SPEED]) {
      const start: Moment = { at: 0, speed, ...full };
      const bare = await measure(page, 16, [{ ...start, volumes: { music: 0 } }]);
      const works = await measure(page, 16, [{ ...start, volumes: { music: 0 }, machines }]);
      const { peak, loudness, voices } = await measure(page, 16, [{ ...start, machines }]);
      const more = works.loudness - bare.loudness;
      if (more > 2) fail(`at ${speed}, fittings make the works ${db(more)} dB louder`);
      if (peak > HEADROOM) fail(`with fittings at ${speed}: peaks at ${db(peak)} dB, over the headroom of ${HEADROOM} dB`);
      if (loudness > LOUDNESS.full[1]) fail(`with fittings at ${speed}: ${db(loudness)} LUFS is too loud`);
      if (voices.refused > voices.played * 0.1) fail(`with fittings at ${speed}, ${voices.refused} voices were turned away and ${voices.played} played`);
      heard.push(`${db(more)} dB more at ${speed}, ${db(loudness)} LUFS with music, peaks of ${db(peak)} dB, ${voices.refused} of ${voices.played + voices.refused} voices refused`);
    }
    return heard.join('; ');
  }],

  ['a mallet knocks between the blows', async (page) => {
    const off: number[] = [];
    const seconds = 6;
    const planter: PretendMachine = { kind: 'planter', pace: 4, pegs: ALL_PEGS };
    for (const speed of SPEEDS) {
      const cell = 60 / (speed * CELLS_PER_SECTION);
      const works = (machine: PretendMachine): Moment[] => [{ at: 0, speed, volumes: { ...quiet, master: 0.4 }, machines: [machine] }];
      const due: number[] = [];
      for (let step = 1 + planter.pace; ; step += planter.pace) {
        const time = (step + 0.25 + mallet.cellsLater!) * cell + DELAY;
        if (time > seconds - 0.1) break;
        if (time > 1) due.push(time);
      }
      const landed = await page.evaluate((given) => window.soundChecks!.landings(given.seconds, given.moments, given.without, given.due), {
        seconds,
        moments: works({ ...planter, fitting: 'mallet' }),
        without: works(planter),
        due,
      });
      off.push(...landed.map((late) => late * 1000));
      const worst = Math.max(...landed.map(Math.abs));
      if (worst > 0.01) fail(`the mallet at ${speed} is up to ${(worst * 1000).toFixed(0)} ms off`);
    }
    return `${off.length} knocks, from ${Math.min(...off).toFixed(0)} to ${Math.max(...off).toFixed(0)} ms off`;
  }],

  ...(['', 'crimper', 'crimper flocker', 'crimper flocker planter', 'crimper flocker planter shepherd', 'crimper shaker shepherd'] as const).map((kinds) => [`the tune leaves no gap with ${kinds || 'no machine'}`, async (page: Page) => {
    const machines = kinds.split(' ').flatMap((kind) => crew(7).filter((machine) => machine.kind === kind));
    const heard: string[] = [];
    for (const [place, inside] of [['shed', 0], ['carriage', 1]] as const) {
      // Once through the whole tune on the slowest belt, without the lowest notes, which a laptop does not give back.
      const levels = await page.evaluate((given) => window.soundChecks!.levels(given.seconds, given.moments, 1, 180), {
        seconds: 92, moments: [{ at: 0, speed: SPEEDS[0]!, inside, machines, locomotive: true, volumes: { effects: 0, ambience: 0 } }],
      });
      const playing = levels.slice(1);
      const quietest = Math.min(...playing);
      const drop = playing.toSorted((a, b) => a - b)[Math.floor(playing.length / 2)]! - quietest;
      if (drop > 8) fail(`with ${kinds || 'no machine'}, the tune drops by ${db(drop)} dB in second ${levels.indexOf(quietest)}, heard from the ${place}`);
      heard.push(`${db(drop)} dB in the ${place}`);
    }
    return `the quietest second lies below the middle one by ${heard.join(' and ')}`;
  }] as [string, (page: Page) => Promise<string>]),

  ['the crank can be let go of', async (page) => {
    // Pulls with a hand that is in no hurry, and then somebody who has to think.
    const pulls = [1, 3.6, 6.2, 8.8, 20, 22.6].map((at): Moment => ({ at, commands: [{ type: 'crank' }] }));
    const levels = await page.evaluate((given) => window.soundChecks!.levels(given.seconds, given.moments, 0.5, 180), {
      seconds: 30, moments: [{ at: 0, rules: 'new game', inside: 1, volumes: { effects: 0, ambience: 0 } }, ...pulls],
    });
    const heard = levels.slice(3);
    const quietest = Math.min(...heard);
    if (quietest < -48) fail(`with the hand off the crank it is almost silent in second ${levels.indexOf(quietest) / 2}: ${db(quietest)} dB`);
    if (levels[0]! > -75) fail(`music is heard before the first pull: ${db(levels[0]!)} dB`);
    return `never below ${db(quietest)} dB from the first pull on, and nothing before it`;
  }],

  ...SPEEDS.map((speed) => [`levels at ${speed}`, async (page: Page) => {
    const alone = await measure(page, 16, [{ at: 0, speed, inside: 1 }]);
    const busy = await measure(page, 16, [{ at: 0, speed, ...full }]);
    for (const [name, { peak, loudness }] of [['alone', alone], ['full', busy]] as const) {
      const [low, high] = LOUDNESS[name];
      if (peak > HEADROOM) fail(`${name} at ${speed}: peaks at ${db(peak)} dB, over the headroom of ${HEADROOM} dB`);
      if (loudness < low || loudness > high) fail(`${name} at ${speed}: ${db(loudness)} LUFS is outside ${low} to ${high}`);
    }
    const { played, refused } = busy.voices;
    if (refused > played * 0.1) fail(`at ${speed}, ${refused} voices were turned away and ${played} played`);
    return `carriage alone ${db(alone.loudness)} LUFS, full factory ${db(busy.loudness)} LUFS with peaks of ${db(busy.peak)} dB`;
  }] as [string, (page: Page) => Promise<string>]),

  ['levels with the real rules', async (page) => {
    const heard: string[] = [];
    const starts = [['a late factory at 30', lateFactory(30)], [`a late factory at ${TOP_SPEED}`, lateFactory(TOP_SPEED)], [`one with fittings and fast shafts at ${TOP_SPEED}`, fittedFactory(TOP_SPEED)], ['the fullest factory there can be', fullestFactory()]] as const;
    for (const [name, start] of starts) {
      const { peak, loudness } = await measure(page, 40, [start]);
      const music = await measure(page, 40, [{ ...start, volumes: { effects: 0, ambience: 0 } }]);
      const [low, high] = LOUDNESS.full;
      if (peak > HEADROOM) fail(`${name} peaks at ${db(peak)} dB, over the headroom of ${HEADROOM} dB`);
      if (loudness < low || loudness > high) fail(`${name}: ${db(loudness)} LUFS is outside ${low} to ${high}`);
      if (music.loudness < loudness - 10) fail(`${name} drowns its music: ${db(music.loudness)} of ${db(loudness)} LUFS`);
      heard.push(`${db(loudness)} LUFS for ${name}, of which music ${db(music.loudness)}, with peaks of ${db(peak)} dB`);
    }
    return heard.join('; ');
  }],

  ['blows land on the beat', async (page) => {
    const off: number[] = [];
    for (const speed of SPEEDS) {
      for (const [kind, strikeAt] of [['crimper', 0], ['planter', 0.25], ['shaker', 0.5]] as const) {
        const seconds = Math.max(6, (3 * 60) / speed);
        const cell = 60 / (speed * CELLS_PER_SECTION);
        const pace = 8;
        // Quiet enough to leave the limiter alone, or the machine could not be taken out of the mix by itself.
        const striking = (pace: number): Moment[] => [{ at: 0, speed, volumes: { ...quiet, master: 0.4 }, machines: [{ kind, pace, pegs: ALL_PEGS }] }];
        // It strikes on the first cell that passes and then once a section. The first second is for the belt to get going.
        const due: number[] = [];
        for (let step = 1 + pace; ; step += pace) {
          const time = (step + strikeAt) * cell + DELAY;
          // The Shaker's other beater lands when the machine is half ready for the next strike.
          const second = kind === 'shaker' ? shaker.second!.charge / SHAKER_PACE : 0;
          if (time + second > seconds - 0.1) break;
          if (time > 1) due.push(time, ...(second ? [time + second] : []));
        }
        const landed = await page.evaluate((given) => window.soundChecks!.landings(given.seconds, given.moments, given.without, given.due), {
          seconds,
          moments: striking(pace),
          // The same machine too tired to strike again, which leaves the blows without the dry clicks between them.
          without: striking(Infinity),
          due,
        });
        off.push(...landed.map((late) => late * 1000));
        const worst = Math.max(...landed.map(Math.abs));
        if (worst > 0.01) fail(`the ${kind} at ${speed} is up to ${(worst * 1000).toFixed(0)} ms off the beat`);
      }
    }
    return `${off.length} blows, from ${Math.min(...off).toFixed(0)} to ${Math.max(...off).toFixed(0)} ms off`;
  }],

  ['the tune can be followed by eye', async (page) => {
    // Eight bars, and then the belt stops.
    const speed = SPEEDS[1]!;
    const beat = (60 / (speed * CELLS_PER_SECTION)) * 2;
    const given = { seconds: 24, moments: [{ at: 0, speed }, { at: 20, speed: 0 }] satisfies Moment[] };
    const frames = await page.evaluate(({ seconds, moments }) => window.soundChecks!.tune(seconds, moments), given);
    const notes = frames.flatMap((note, i) => (note && note.secondsAgo < (frames[i - 1]?.secondsAgo ?? Infinity) ? [{ time: i / 60 - note.secondsAgo, height: note.height }] : []));
    if (notes.length < 12) fail(`only ${notes.length} notes of the melody were told in 20 seconds`);
    if (notes.some(({ height }) => height < 0 || height > 1)) fail('a note of the melody lies outside 0 to 1');
    // The first second is for the belt to get going.
    const off = notes.filter(({ time }) => time > 1).map(({ time }, _, [first]) => (time - first!.time) / (beat / 2)).map((halves) => Math.abs(halves - Math.round(halves)) * (beat / 2));
    if (Math.max(...off) > 0.01) fail(`a note of the melody was told ${(Math.max(...off) * 1000).toFixed(0)} ms off the beat`);
    if (frames.at(-1)) fail('the belt stands, and the melody is still told');
    return `${notes.length} notes, at most ${(Math.max(...off) * 1000).toFixed(0)} ms off the beat, and none once the belt stands`;
  }],

  ['the carriage muffles the shed', async (page) => {
    const moments = (inside: number): Moment[] => [{ at: 0, speed: 60, ...full, spliced: false, inside, volumes: { ambience: 0 } }];
    const [outside, inside] = [await brightness(page, 8, moments(0)), await brightness(page, 8, moments(1))];
    if (inside > outside - 6) fail(`treble is ${db(outside)} dB in the shed and ${db(inside)} dB in the carriage`);
    return `treble falls from ${db(outside)} dB to ${db(inside)} dB below the whole`;
  }],

  ['the night carriage sleeps', async (page) => {
    // The first bar of a tune in the berth is planned while the way in is still going on, so the first seconds don't count.
    const works: Moment = { at: 0, speed: 36, ...full, night: true, inside: 1 };
    const [day, night] = [await measure(page, 20, [works]), await measure(page, 20, [{ ...works, seat: 'night' }])];
    if (night.loudness > day.loudness - 4) fail(`the berth is no quieter than the seat by day: ${db(night.loudness)} and ${db(day.loudness)} LUFS`);
    if (night.peak > HEADROOM) fail(`the berth peaks at ${db(night.peak)} dB`);
    const alone = async (name: string, volumes: NonNullable<Moment['volumes']>) => {
      const { loudness } = await measure(page, 20, [{ ...works, seat: 'night', volumes }]);
      return [name, loudness] as const;
    };
    const parts = [await alone('music', { effects: 0, ambience: 0 }), await alone('works', { music: 0, ambience: 0 }), await alone('sleepers', { music: 0, effects: 0 })];
    const [, tune] = parts[0]!;
    for (const [name, loudness] of parts.slice(1)) if (loudness > tune - 2) fail(`the ${name} drown the lullaby: ${db(loudness)} and ${db(tune)} LUFS`);
    const claps = await Promise.all((['day', 'night'] as const).map((seat) => measure(page, 4, [{ at: 0, inside: 1, seat, volumes: { ambience: 0 } }, { at: 1.5, cue: 'applause' }])));
    const muffled = claps[0]!.loudness - claps[1]!.loudness;
    if (muffled < 12) fail(`the applause of the day train is only ${db(muffled)} dB softer in the berth`);
    return `${db(night.loudness)} LUFS beside ${db(day.loudness)} by day: ${parts.map(([name, loudness]) => `${name} ${db(loudness)}`).join(', ')}. The applause above is ${db(muffled)} dB softer`;
  }],

  ['a stopped loop is silent', async (page) => {
    const levels = await perSecond(page, 12, [{ at: 0, speed: 60, ...full, machines: fitted(full.machines!) }, { at: 5, speed: 0 }]);
    const [playing, after] = [levels[4]!, levels.at(-1)!];
    if (after > -75) fail(`six seconds after the belt stops there is still sound at ${db(after)} dB`);
    return `from ${db(playing)} dB to ${Number.isFinite(after) ? `${db(after)} dB` : 'nothing at all'} within six seconds`;
  }],

  ['the arrival is silent', async (page) => {
    // Joins the train at the end of its braking.
    const { from, near } = approach(-12);
    const letGo = near + 2;
    const levels = await perSecond(page, Math.ceil(letGo + 16), [from, { at: letGo, commands: [{ type: 'let-go' }] }]);
    const [crawling, arrived] = [levels[Math.floor(letGo)]!, levels.at(-1)!];
    if (crawling < -50) fail(`the belt crawls into the station at only ${db(crawling)} dB`);
    if (arrived > -75) fail(`at the station there is still sound at ${db(arrived)} dB`);
    return `from ${db(crawling)} dB on the last few metres to ${Number.isFinite(arrived) ? `${db(arrived)} dB` : 'nothing at all'}`;
  }],

  ['the last journey', async (page) => {
    const moments = lastJourney(0);
    const everyone = await measure(page, 60, moments);
    const levels = await perSecond(page, 70, moments);
    const train = await perSecond(page, 45, [{ ...moments[0]!, volumes: { music: 0 } }, ...moments.slice(1)]);
    /** Out through the doors, up in the hills, and the last metres to the platform. */
    const [doors, hills, platform] = [mean(levels.slice(20, 34)), mean(levels.slice(37, 45)), mean(levels.slice(53, 56))];
    const [, high] = LOUDNESS.full;
    if (everyone.peak > HEADROOM) fail(`the last journey peaks at ${db(everyone.peak)} dB, over the headroom of ${HEADROOM} dB`);
    if (everyone.loudness > high) fail(`the last journey is too loud: ${db(everyone.loudness)} LUFS`);
    if (hills < doors + 1 || platform > hills - 4) fail(`the last journey does not rise and fall: ${db(doors)}, ${db(hills)}, ${db(platform)} dB`);
    if (mean(train.slice(37, 45)) > hills - 5) fail(`the train drowns the tune: ${db(mean(train.slice(37, 45)))} of ${db(hills)} dB`);
    if (levels.at(-1)! > -75) fail(`the train stands, and there is still sound at ${db(levels.at(-1)!)} dB`);

    const skipped = await perSecond(page, 36, [...moments.filter(({ at }) => at < 30), { at: 30, rolls: null, outdoors: 0 }]);
    if (skipped.at(-1)! > -75) fail(`five seconds after the scene is skipped there is still sound at ${db(skipped.at(-1)!)} dB`);
    return `${db(everyone.loudness)} LUFS with peaks of ${db(everyone.peak)} dB; ${db(doors)} dB at the doors, ${db(hills)} in the hills, ${db(platform)} at the platform, then nothing`;
  }],

  ['a change of speed is smooth', async (page) => {
    const moments: Moment[] = Array.from({ length: 17 }, (_, i) => ({ at: i, speed: 10 + i * 5, ...(i === 0 ? full : {}) }));
    const { peak, loudness, voices } = await measure(page, 18, moments);
    if (peak > HEADROOM) fail(`speeding up from 10 to 90 peaks at ${db(peak)} dB`);
    return `${db(loudness)} LUFS, peaks of ${db(peak)} dB, ${voices.played} voices`;
  }],
];

async function measure(page: Page, seconds: number, moments: Moment[], without?: Moment[]) {
  return page.evaluate((given) => window.soundChecks!.measure(given.seconds, given.moments, given.without), { seconds, moments, without });
}

/** Loudness of every second, in decibels. */
async function perSecond(page: Page, seconds: number, moments: Moment[]): Promise<number[]> {
  return page.evaluate((given) => window.soundChecks!.levels(given.seconds, given.moments, 1), { seconds, moments });
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

async function brightness(page: Page, seconds: number, moments: Moment[]) {
  return page.evaluate((given) => window.soundChecks!.brightness(given.seconds, given.moments, 2500), { seconds, moments });
}

const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await launchBrowser();
try {
  const address = server.resolvedUrls?.local[0];
  if (!address) throw new Error('The development server has no address');
  const jobs = checks.filter(([name]) => name.includes(options.only ?? ''));
  if (options.save) {
    const folder = resolve(options.save);
    mkdirSync(folder, { recursive: true });
    for (const [name, excerpt] of Object.entries(EXCERPTS)) {
      jobs.push([`save ${name}`, async (page) => {
        const wav = await page.evaluate(({ seconds, moments }) => window.soundChecks!.wav(seconds, moments), excerpt());
        writeFileSync(join(folder, `${name}.wav`), Buffer.from(wav, 'base64'));
        return join(folder, `${name}.wav`);
      }]);
    }
  }

  await Promise.all(
    Array.from({ length: 4 }, async () => {
      const page = await browser.newPage();
      const problems = collectProblems(page);
      await page.goto(`${address}src/audio/bench/index.html`);
      await page.waitForFunction(() => window.soundChecks !== undefined, null, { timeout: 30_000 }).catch(() => {
        throw new Error(`The listening room did not open.\n  ${problems.join('\n  ')}`);
      });
      for (const problem of await page.evaluate(() => window.soundChecks!.load())) fail(problem);
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const [name, run] = job;
        console.log(`${name}: ${await run(page)}`);
      }
      for (const problem of problems) fail(`page: ${problem}`);
    }),
  );
} finally {
  await browser.close();
  await server.close();
}

for (const failure of new Set(failures)) console.error(`ERROR ${failure}`);
process.exitCode = failures.length > 0 ? 1 : 0;
