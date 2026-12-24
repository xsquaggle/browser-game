/**
 * Plays the real sound engine into memory, faster than real time and without
 * loudspeakers, so that the result can be measured and saved.
 */
import type { Listener } from '../index.ts';
import type { Bank } from '../engine/bank.ts';
import { Soundscape } from '../soundscape.ts';
import { PretendFactory } from './pretend-factory.ts';
import type { Settings } from './pretend-factory.ts';

export const RATE = 48_000;
const FRAME = 1 / 60;

export interface Moment extends Partial<Settings> {
  /** Seconds from the start. */
  at: number;
  /** 0 in the shed, 1 in the carriage. */
  inside?: number;
  cue?: string;
  volumes?: Partial<Record<'master' | 'music' | 'effects' | 'ambience', number>>;
}

export interface Rendering {
  channels: Float32Array[];
  report: Soundscape['report'];
}

/** The middle of the shed, looking at the stage from where the audience would sit. */
const SEAT: Listener = { alpha: 1, inside: 0, position: { x: 0, y: 4, z: 34 }, right: { x: 1, y: 0, z: 0 } };

export async function render(bank: Bank, seconds: number, moments: readonly Moment[]): Promise<Rendering> {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const soundscape = new Soundscape(context, bank);
  const factory = new PretendFactory();
  const waiting = moments.toSorted((a, b) => a.at - b.at);
  let inside = 0;
  let last = 0;

  const frame = (time: number) => {
    const cues: string[] = [];
    while (waiting[0] && waiting[0].at <= time + 1e-6) {
      const { at: _at, inside: nowInside, cue, volumes, ...settings } = waiting.shift()!;
      factory.change(settings);
      inside = nowInside ?? inside;
      if (cue) cues.push(cue);
      for (const [channel, volume] of Object.entries(volumes ?? {})) {
        soundscape.setVolume(channel as 'master', volume);
      }
    }
    const { events, alpha } = factory.advance(time - last);
    last = time;
    soundscape.hear(factory.state, events, { ...SEAT, alpha, inside });
    for (const cue of cues) soundscape.playCue(cue);
  };

  frame(0);
  for (let time = FRAME; time < seconds; time += FRAME) {
    void context.suspend(time).then(() => {
      frame(context.currentTime);
      return context.resume();
    });
  }
  const buffer = await context.startRendering();
  return { channels: [buffer.getChannelData(0), buffer.getChannelData(1)], report: soundscape.report };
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
