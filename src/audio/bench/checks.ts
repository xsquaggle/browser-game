/** What `npm run check:audio` calls in the page. Everything returned is plain data. */
import { cues, fittingSounds, machineSounds } from '../catalogue.ts';
import { Bank, recordingUrls } from '../engine/bank.ts';
import { INSTRUMENT_NAMES } from '../music/instruments/index.ts';
import { decibels, level, loudness, peak } from './loudness.ts';
import { RATE, render, toWav } from './render.ts';
import type { Moment, Rendering } from './render.ts';

export interface Measurement {
  /** Highest sample, in decibels below full scale. */
  peak: number;
  /** Loudness of the whole, in LUFS. */
  loudness: number;
  voices: { played: number; refused: number; cut: number };
}

export interface Checks {
  /** Loads every sound. Returns what went wrong. */
  load(): Promise<string[]>;
  recordings(): { name: string; take: number; seconds: number; peak: number; loudness: number; start: number }[];
  /** Names used by sounds and cues, and names of files that exist. */
  names(): { wanted: string[]; present: string[]; cues: string[]; machines: string[]; instruments: string[] };
  /** Measures what is left after taking away `without`, if it is given. */
  measure(seconds: number, moments: readonly Moment[], without?: readonly Moment[]): Promise<Measurement>;
  /** Loudness of each stretch of the given length, in decibels. With `above`, of what lies above this frequency. */
  levels(seconds: number, moments: readonly Moment[], stretch: number, above?: number): Promise<number[]>;
  /** Share of the energy above a frequency, in decibels against the whole. */
  brightness(seconds: number, moments: readonly Moment[], above: number): Promise<number>;
  /**
   * For blows that `moments` has and `without` lacks: how many seconds after each due
   * time it lands. Looks 60 ms either way. Infinity if there is nothing.
   */
  landings(seconds: number, moments: readonly Moment[], without: readonly Moment[], due: readonly number[]): Promise<number[]>;
  /** What `tune` says, 60 times a second. */
  tune(seconds: number, moments: readonly Moment[]): Promise<Rendering['tune']>;
  /** A finished WAV file, as base64. */
  wav(seconds: number, moments: readonly Moment[]): Promise<string>;
}

export function createChecks(): Checks {
  const bank = new Bank(new OfflineAudioContext(2, RATE, RATE));
  /** The same rendering twice is the same to the last sample, so what differs can be taken out by itself. */
  const difference = async (seconds: number, moments: readonly Moment[], without: readonly Moment[]): Promise<Rendering> => {
    const { channels, ...rest } = await render(bank, seconds, moments);
    const { channels: others } = await render(bank, seconds, without);
    return { channels: channels.map((channel, i) => channel.map((value, k) => value - others[i]![k]!)), ...rest };
  };
  const measured = ({ channels, report }: Rendering): Measurement => ({
    peak: decibels(peak(channels)),
    loudness: loudness(channels),
    voices: { played: report.played, refused: report.refused, cut: report.cut },
  });

  return {
    async load() {
      await bank.load();
      return bank.problems;
    },
    recordings: () =>
      bank.recordingNames().flatMap((name) =>
        (recordingUrls().get(name) ?? []).map((_, take) => {
          const buffer = bank.recording(name, take)!;
          const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
          const highest = peak(channels);
          const start = channels[0]!.findIndex((value) => Math.abs(value) > highest * 0.1) / buffer.sampleRate;
          return { name, take: take + 1, seconds: buffer.duration, peak: decibels(highest), loudness: loudness(channels), start };
        }),
      ),
    names: () => ({
      wanted: [
        ...new Set([
          ...[...machineSounds.values()].flatMap((sound) => [sound.recording, ...(sound.occasionally ? [sound.occasionally.recording] : [])]),
          ...[...fittingSounds.values()].map((sound) => sound.recording),
          ...[...cues.values()].flatMap((cue) => [...(cue.recording ? [cue.recording] : []), ...(cue.parts ?? []).map((part) => part.recording)]),
          ...['clack', 'stroke', 'missed', 'belt', 'shed', 'carriage', 'rail', 'chuff', 'rolling', 'paper', 'country'],
        ]),
      ].sort(),
      present: [...recordingUrls().keys()].sort(),
      cues: [...cues.keys()],
      machines: [...machineSounds.keys()],
      instruments: [...INSTRUMENT_NAMES],
    }),
    measure: async (seconds, moments, without) =>
      measured(without ? await difference(seconds, moments, without) : await render(bank, seconds, moments)),
    levels: async (seconds, moments, stretch, above) => {
      const rendered = await render(bank, seconds, moments);
      const channels = above === undefined ? rendered.channels : [await highPart(rendered.channels[0]!, above)];
      const size = stretch * RATE;
      return Array.from({ length: Math.floor(seconds / stretch) }, (_, i) => level(channels, i * size, (i + 1) * size));
    },
    brightness: async (seconds, moments, above) => {
      const { channels } = await render(bank, seconds, moments);
      return level([await highPart(channels[0]!, above)]) - level([channels[0]!]);
    },
    landings: async (seconds, moments, without, due) => {
      const { channels } = await difference(seconds, moments, without);
      const sound = channels[0]!.map((value, i) => Math.abs(value + channels[1]![i]!));
      return due.map((time) => {
        const from = Math.round((time - 0.06) * RATE);
        const around = sound.subarray(from, Math.round((time + 0.06) * RATE));
        const highest = around.reduce((most, value) => Math.max(most, value), 0);
        if (highest < 0.001) return Infinity;
        return (from + around.findIndex((value) => value > highest / 4)) / RATE - time;
      });
    },
    tune: async (seconds, moments) => (await render(bank, seconds, moments)).tune,
    wav: async (seconds, moments) => {
      const { channels } = await render(bank, seconds, moments);
      let text = '';
      const bytes = toWav(channels);
      for (let i = 0; i < bytes.length; i += 32_768) text += String.fromCharCode(...bytes.subarray(i, i + 32_768));
      return btoa(text);
    },
  };
}

/** What lies above a frequency. */
async function highPart(channel: Float32Array, above: number): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, channel.length, RATE);
  const buffer = new AudioBuffer({ length: channel.length, sampleRate: RATE });
  buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, 0);
  const source = new AudioBufferSourceNode(context, { buffer });
  const [first, second] = [0, 1].map(() => new BiquadFilterNode(context, { type: 'highpass', frequency: above }));
  source.connect(first!).connect(second!).connect(context.destination);
  source.start();
  return (await context.startRendering()).getChannelData(0);
}
