/**
 * Turns the raw takes into the files the game loads: cut, cleaned, brought into key, set
 * to one loudness and compressed. Needs ffmpeg.
 *
 *   npm run audio:master -- --takes <folder> [--only crimper,planter]
 *
 * The folder holds the raw takes as `<job id>-<take>.wav`. They are not in the
 * repository because of their size. recipes.ts says how each was made.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { filter, loudestStretch } from '../../src/audio/music/instruments/dsp.ts';
import type { Samples } from '../../src/audio/music/instruments/dsp.ts';
import { ROOT } from '../lib/paths.ts';
import { recipes } from './recipes.ts';
import type { Recipe, Take } from './recipes.ts';

/** The filters in dsp.ts are written for this rate. The Opus encoder converts it. */
const RATE = 44_100;
const OUT = join(ROOT, 'src/audio/recordings');
/** Loudest 50 ms of a blow or phrase, the same as for the instruments, and the average of a loop. */
const LOUDNESS = { blow: 0.2, phrase: 0.2, loop: 0.1 };
/** Highest sample allowed. The compression that follows can add about one decibel. */
const CEILING = 0.8;

const { values: options } = parseArgs({ options: { takes: { type: 'string' }, only: { type: 'string' } } });
if (!options.takes) throw new Error('Say where the raw takes are: --takes <folder>');
const only = options.only?.split(',');

mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const recipe of recipes) {
  if (only && !only.includes(recipe.name)) continue;
  let number = 0;
  for (const { job, takes } of recipe.requests) {
    for (const take of takes) {
      number++;
      const sound = master(read(join(options.takes, `${job}-${take.take}.wav`), recipe.tune ?? 1), recipe, take);
      const file = join(OUT, `${recipe.name}-${number}.ogg`);
      write(sound, file, recipe.role === 'loop' ? 72 : 64);
      const { size } = statSync(file);
      bytes += size;
      console.log(`${relative(ROOT, file)}  ${(sound.length / RATE).toFixed(2)} s, ${(size / 1000).toFixed(1)} kB`);
    }
  }
}
console.log(`${(bytes / 1e6).toFixed(2)} MB`);

function master(raw: Samples, { role, highpass = 40, tune = 1, fade = 0.04 }: Recipe, { from, seconds }: Take): Samples {
  // Filter before cutting, so that the filter has settled by the time the sound starts.
  filter(raw, 'high', highpass);
  let start = Math.round((from / tune) * RATE);
  const length = Math.round((seconds / tune) * RATE);
  if (role === 'blow') start = Math.max(0, landing(raw, start, length) - Math.round(0.002 * RATE));
  const sound = raw.slice(start, start + length);

  if (role !== 'loop') {
    const fadeIn = Math.round((role === 'blow' ? 0.0015 : 0.012) * RATE);
    for (let i = 0; i < fadeIn; i++) sound[i]! *= i / fadeIn;
    const fadeOut = Math.min(sound.length, Math.round(fade * RATE));
    for (let i = 0; i < fadeOut; i++) sound[sound.length - 1 - i]! *= Math.sin((Math.PI / 2) * (i / fadeOut)) ** 2;
  }

  const average = Math.sqrt(sound.reduce((sum, value) => sum + value * value, 0) / sound.length);
  const loudness = role === 'loop' ? average : loudestStretch(sound);
  const scale = Math.min(LOUDNESS[role] / loudness, CEILING / highest(sound));
  return sound.map((value) => value * scale);
}

/** The sample at which the blow lands: the first one that reaches an eighth of its peak. */
function landing(raw: Samples, start: number, length: number): number {
  const stretch = raw.subarray(start, start + length);
  const enough = highest(stretch) / 8;
  return start + stretch.findIndex((value) => Math.abs(value) >= enough);
}

function highest(sound: Samples): number {
  return sound.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
}

/** Reads a file as one channel. `tune` above 1 makes it higher and shorter. */
function read(file: string, tune: number): Samples {
  const change = `aresample=48000,asetrate=${Math.round(48_000 * tune)},aresample=${RATE}`;
  const bytes = ffmpeg(['-i', file, '-af', change, '-ac', '1', '-f', 'f32le', '-']);
  return new Float32Array(new Uint8Array(bytes).buffer);
}

function write(sound: Samples, file: string, kilobits: number): void {
  const input = Buffer.from(sound.buffer, sound.byteOffset, sound.byteLength);
  const encode = ['-c:a', 'libopus', '-b:a', `${kilobits}k`, '-map_metadata', '-1', '-fflags', '+bitexact'];
  ffmpeg(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', ...encode, '-y', file], input);
}

function ffmpeg(args: string[], input?: Buffer): Buffer {
  const result = spawnSync('ffmpeg', ['-v', 'error', ...args], { ...(input ? { input } : {}), maxBuffer: 2 ** 28 });
  if (result.error) throw new Error('ffmpeg did not start. Is it installed?', { cause: result.error });
  if (result.status !== 0) throw new Error(`ffmpeg: ${result.stderr.toString()}`);
  return result.stdout;
}
