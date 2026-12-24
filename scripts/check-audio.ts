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
import { ALL_PEGS, crew } from '../src/audio/bench/pretend-factory.ts';
import type { Moment } from '../src/audio/bench/render.ts';
import { CELLS_PER_SECTION, MAIN, TICKS_PER_SECOND } from '../src/sim/index.ts';
import type { Layout, Placed } from '../src/sim/index.ts';
import { collectProblems, launchBrowser } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';
import { recipes } from './audio/recipes.ts';

const { values: options } = parseArgs({ options: { save: { type: 'string' }, only: { type: 'string' } } });

/** Speeds in sections a minute, from the first crank to a late factory. */
const SPEEDS = [10, 30, 60, 90];
/** The whole mix, in LUFS. A lone music box may be quiet, a full factory may not be deafening. */
const LOUDNESS = { alone: [-34, -20], full: [-23, -15] } as const;
/** Above this many decibels below full scale the ceiling in the mixer starts to bend the sound. */
const HEADROOM = -2.5;
const MAX_BYTES = 1_500_000;
/**
 * Seconds from the moment the simulation reaches a cell to the sound of it: the strip is
 * drawn one tick behind, sound follows the picture by LAG in soundscape.ts, and the
 * limiter looks six milliseconds ahead.
 */
const DELAY = 1 / TICKS_PER_SECOND + 0.035 + 0.006;

const full: Partial<Moment> = { machines: crew(20), undercroft: true, spliced: true, mountains: true };
const quiet = { music: 0, ambience: 0 } as const;

const placed = (kind: string, run: string, bay: number, pegs?: string): Placed => ({ kind, run, bay, ...(pegs ? { pegs } : {}) });
/** Works a player might have after the splice, under the real rules: things fall, coins drop, passengers sigh. */
const loop = (sectionsPerMinute: number): Layout => ({
  phase: 'loop',
  sectionsPerMinute,
  machines: [
    placed('crimper', 'floor', 0, '10100000'),
    placed('flocker', 'floor', 2),
    placed('flocker', 'floor', 3),
    placed('planter', 'floor', 5),
    placed('planter', 'floor', 6, '11110000'),
    placed('village-press', 'floor', 7, '10001000'),
    placed('shepherd', 'stage', 0, '00001111'),
    placed('weather-loft', 'stage', 2, '01000100'),
    placed('shaker', 'return', 3),
    placed('shaker', 'ceiling', 3, '10101010'),
  ],
});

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
      const { peak } = await measure(page, 1.5, [{ at: 0.1, cue, inside: 0.5, volumes: { ambience: 0 } }]);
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
    return `${heard.join(', ')}. The belt: ${db(belt.loudness)} LUFS and ${db(belt.peak)} dB`;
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
    for (const speed of [55, 90]) {
      const { peak, loudness } = await measure(page, 40, [{ at: 0, rules: loop(speed) }]);
      const music = await measure(page, 40, [{ at: 0, rules: loop(speed), volumes: { effects: 0, ambience: 0 } }]);
      const [low, high] = LOUDNESS.full;
      if (peak > HEADROOM) fail(`a loop at ${speed} peaks at ${db(peak)} dB, over the headroom of ${HEADROOM} dB`);
      if (loudness < low || loudness > high) fail(`a loop at ${speed}: ${db(loudness)} LUFS is outside ${low} to ${high}`);
      if (music.loudness < loudness - 10) fail(`a loop at ${speed} drowns its music: ${db(music.loudness)} of ${db(loudness)} LUFS`);
      heard.push(`${db(loudness)} LUFS at ${speed}, of which music ${db(music.loudness)}, with peaks of ${db(peak)} dB`);
    }
    return heard.join('; ');
  }],

  ['blows land on the beat', async (page) => {
    const off: number[] = [];
    for (const speed of [30, 60, 90]) {
      for (const [kind, strikeAt] of [['crimper', 0], ['planter', 0.25], ['shaker', 0.5]] as const) {
        const seconds = 6;
        const cell = 60 / (speed * CELLS_PER_SECTION);
        const pace = 8;
        // Quiet enough to leave the limiter alone, or the machine could not be taken out of the mix by itself.
        const striking = (pace: number): Moment[] => [{ at: 0, speed, volumes: { ...quiet, master: 0.4 }, machines: [{ kind, pace, pegs: ALL_PEGS }] }];
        // It strikes on the first cell that passes and then once a section. The first second is for the belt to get going.
        const due: number[] = [];
        for (let step = 1 + pace; ; step += pace) {
          const time = (step + strikeAt) * cell + DELAY;
          if (time > seconds - 0.1) break;
          if (time > 1) due.push(time);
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

  ['the carriage muffles the shed', async (page) => {
    const moments = (inside: number): Moment[] => [{ at: 0, speed: 60, ...full, spliced: false, inside, volumes: { ambience: 0 } }];
    const [outside, inside] = [await brightness(page, 8, moments(0)), await brightness(page, 8, moments(1))];
    if (inside > outside - 6) fail(`treble is ${db(outside)} dB in the shed and ${db(inside)} dB in the carriage`);
    return `treble falls from ${db(outside)} dB to ${db(inside)} dB below the whole`;
  }],

  ['a stopped loop is silent', async (page) => {
    const levels = await page.evaluate(
      (moments) => window.soundChecks!.levels(12, moments, 1),
      [{ at: 0, speed: 60, ...full }, { at: 5, speed: 0 }] as Moment[],
    );
    const [playing, after] = [levels[4]!, levels.at(-1)!];
    if (after > -75) fail(`six seconds after the belt stops there is still sound at ${db(after)} dB`);
    return `from ${db(playing)} dB to ${Number.isFinite(after) ? `${db(after)} dB` : 'nothing at all'} within six seconds`;
  }],

  ['a change of speed is smooth', async (page) => {
    const moments: Moment[] = Array.from({ length: 17 }, (_, i) => ({ at: i, speed: 10 + i * 5, ...(i === 0 ? full : {}) }));
    const { peak, loudness, voices } = await measure(page, 18, moments);
    if (peak > HEADROOM) fail(`speeding up from 10 to 90 peaks at ${db(peak)} dB`);
    return `${db(loudness)} LUFS, peaks of ${db(peak)} dB, ${voices.played} voices`;
  }],
];

/** A few minutes of play for people to listen to, after the first minute, the splice and the ending in the game bible. */
const EXCERPTS: Readonly<Record<string, { seconds: number; moments: Moment[] }>> = {
  'first-minute': {
    seconds: 90,
    moments: [
      { at: 0, rules: 'new game', inside: 1 },
      ...Array.from({ length: 41 }, (_, i): Moment => ({ at: 3 + i * 1.5, cue: 'crank', commands: [{ type: 'crank' }] })),
      { at: 8, inside: 0.5 },
      { at: 8.5, inside: 0 },
      { at: 13, cue: 'crane' },
      { at: 15, commands: [{ type: 'place', kind: 'crimper', strip: MAIN, run: 'stage', bay: 2 }] },
      { at: 46, cue: 'crane' },
      { at: 48, commands: [{ type: 'place', kind: 'flocker', strip: MAIN, run: 'stage', bay: 3 }] },
      { at: 65.4, cue: 'stamp' },
    ],
  },
  'full-factory': {
    seconds: 60,
    moments: [
      { at: 0, speed: 55, machines: crew(7) },
      { at: 14, cue: 'undercroft' },
      { at: 18, undercroft: true, machines: crew(14) },
      { at: 34, inside: 1 },
      { at: 42, inside: 0, mountains: true },
    ],
  },
  'real-loop': { seconds: 60, moments: [{ at: 0, rules: loop(55) }] },
  splice: {
    seconds: 50,
    moments: [
      { at: 0, speed: 55, machines: crew(14), undercroft: true, mountains: true },
      ...[8, 10, 12, 14].map((at): Moment => ({ at, cue: 'warning' })),
      { at: 17, ...full },
    ],
  },
  ending: {
    seconds: 80,
    moments: [
      { at: 0, speed: 55, ...full },
      ...Array.from({ length: 20 }, (_, i): Moment => ({ at: 6 + i, speed: 55 * (1 - (i + 1) / 20) ** 1.5 })),
      { at: 33, cue: 'glass' },
      { at: 35, cue: 'shears' },
      { at: 39, cue: 'cut' },
      { at: 42, cue: 'doors' },
      { at: 48, cue: 'settle' },
      { at: 53, cue: 'train' },
      { at: 62, cue: 'whistle' },
      { at: 67, cue: 'arrival' },
    ],
  },
  'speeding-up': {
    seconds: 40,
    moments: Array.from({ length: 5 }, (_, i) => ({ at: i * 8, speed: [12, 20, 35, 55, 90][i]!, ...(i === 0 ? { machines: crew(10), undercroft: true } : {}) })),
  },
};

async function measure(page: Page, seconds: number, moments: Moment[], without?: Moment[]) {
  return page.evaluate((given) => window.soundChecks!.measure(given.seconds, given.moments, given.without), { seconds, moments, without });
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
        const wav = await page.evaluate(({ seconds, moments }) => window.soundChecks!.wav(seconds, moments), excerpt);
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
