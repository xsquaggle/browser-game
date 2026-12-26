/**
 * Plays the real sound engine into memory, faster than real time and without
 * loudspeakers, so that the result can be measured and saved.
 */
import type { Command } from '../../sim/index.ts';
import type { Listener, Rolling, TuneNote } from '../index.ts';
import type { Bank } from '../engine/bank.ts';
import { Soundscape } from '../soundscape.ts';
import { PictureCues } from './picture.ts';
import { PretendFactory } from './pretend-factory.ts';
import type { Settings } from './pretend-factory.ts';
import { RealFactory } from './real-factory.ts';

export const RATE = 48_000;
export const FRAME = 1 / 60;

export interface Moment extends Partial<Settings> {
  /** Seconds from the start. */
  at: number;
  /** 0 in the shed, 1 in a carriage. */
  inside?: number;
  /** Which carriage that is. */
  seat?: 'day' | 'night' | null;
  cue?: string;
  volumes?: Partial<Record<'master' | 'music' | 'effects' | 'ambience', number>>;
  /** From here on the real rules apply, starting from `new game` or a saved one. The settings above then do nothing. */
  rules?: string;
  /** What the player does. Only with the real rules. */
  commands?: readonly Command[];
  /** Seconds that then go by unheard. Only with the real rules. */
  skip?: number;
  /** 0 under a roof, 1 under the sky. */
  outdoors?: number;
  /** The belt stands in the picture, whatever the rules do. */
  still?: boolean;
  /** Something that sets off by itself. `null` ends the scene. */
  rolls?: Ride | null;
}

/** Speeds in metres a second, reached evenly, each after so many seconds. It starts from a stand. */
export interface Ride {
  on: Rolling['on'];
  legs: readonly (readonly [seconds: number, speed: number])[];
}

/** How far it has come after some time. After the last leg it stands. */
export function metresAfter({ legs }: Ride, time: number): number {
  let metres = 0;
  let left = time;
  let before = 0;
  for (const [seconds, speed] of legs) {
    const now = Math.min(left, seconds);
    metres += before * now + ((speed - before) * now * now) / (2 * seconds);
    left -= now;
    before = speed;
  }
  return metres;
}

export interface Rendering {
  channels: Float32Array[];
  report: Soundscape['report'];
  /** What `tune` said on each frame. */
  tune: (TuneNote | null)[];
}

/** The middle of the shed, looking at the stage from where the audience would sit. */
const SEAT: Listener = { alpha: 1, inside: 0, position: { x: 0, y: 4, z: 34 }, right: { x: 1, y: 0, z: 0 } };

export async function render(bank: Bank, seconds: number, moments: readonly Moment[]): Promise<Rendering> {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const soundscape = new Soundscape(context, bank);
  const pretend = new PretendFactory();
  const picture = new PictureCues();
  let real: RealFactory | undefined;
  const waiting = moments.toSorted((a, b) => a.at - b.at);
  let inside = 0;
  let seat: 'day' | 'night' | null = 'day';
  let outdoors = 0;
  let still = false;
  let ride: { rolls: Ride; since: number } | undefined;
  let last = 0;
  const tune: (TuneNote | null)[] = [];

  const frame = (time: number) => {
    const cues: string[] = [];
    while (waiting[0] && waiting[0].at <= time + 1e-6) {
      const { at: _at, inside: nowInside, seat: nowSeat, cue, volumes, rules, commands, skip, outdoors: nowOutdoors, still: nowStill, rolls, ...settings } = waiting.shift()!;
      pretend.change(settings);
      if (rules) real = new RealFactory(rules);
      for (const command of commands ?? []) real?.dispatch(command);
      if (skip) real?.advance(skip);
      inside = nowInside ?? inside;
      if (nowSeat !== undefined) seat = nowSeat;
      outdoors = nowOutdoors ?? outdoors;
      still = nowStill ?? still;
      if (rolls !== undefined) ride = rolls ? { rolls, since: time } : undefined;
      if (cue) cues.push(cue);
      for (const [channel, volume] of Object.entries(volumes ?? {})) {
        soundscape.setVolume(channel as 'master', volume);
      }
    }
    const factory = real ?? pretend;
    const { events, alpha } = factory.advance(time - last);
    last = time;
    const rolling = ride && { on: ride.rolls.on, metres: metresAfter(ride.rolls, time - ride.since) };
    soundscape.hear(factory.state, events, { ...SEAT, alpha, inside, seat, outdoors, still, rolling });
    for (const cue of cues) soundscape.playCue(cue);
    if (real) for (const [cue, change] of picture.due(events, real.state, time)) soundscape.playCue(cue, change);
    tune.push(soundscape.tune);
  };

  frame(0);
  let problem: unknown;
  for (let time = FRAME; time < seconds; time += FRAME) {
    void context.suspend(time).then(() => {
      try {
        if (!problem) frame(context.currentTime);
      } catch (error) {
        // A context that is never resumed would wait for ever.
        problem = error;
      }
      return context.resume();
    });
  }
  const buffer = await context.startRendering();
  if (problem) throw problem;
  return { channels: [buffer.getChannelData(0), buffer.getChannelData(1)], report: soundscape.report, tune };
}

/** A plain 16-bit WAV file. */
export function toWav(channels: readonly Float32Array[]): Uint8Array<ArrayBuffer> {
  const frames = channels[0]!.length;
  const bytes = new Uint8Array(44 + frames * channels.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => bytes.set(new TextEncoder().encode(value), at);
  text(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * channels.length * 2, true);
  view.setUint16(32, channels.length * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, bytes.length - 44, true);
  for (let i = 0, at = 44; i < frames; i++) {
    for (const channel of channels) {
      view.setInt16(at, Math.round(Math.max(-1, Math.min(1, channel[i]!)) * 32_767), true);
      at += 2;
    }
  }
  return bytes;
}
