/** Every sound in memory, ready to play: recordings from files, instruments worked out on arrival. */
import { INSTRUMENTS, SAMPLE_RATE } from '../music/instruments/index.ts';
import type { InstrumentName } from '../music/instruments/index.ts';
import type { RenderedNote } from './render-notes.worker.ts';

/** Files in ../recordings, named `<recording>-<take>.ogg`. */
const FILES = import.meta.glob<string>('../recordings/*.ogg', { query: '?url', import: 'default', eager: true });

export interface Pitched {
  buffer: AudioBuffer;
  /** Playback speed that gives the note asked for. */
  rate: number;
}

export function recordingUrls(): ReadonlyMap<string, string[]> {
  const urls = new Map<string, string[]>();
  for (const [path, url] of Object.entries(FILES).sort(([a], [b]) => a.localeCompare(b))) {
    const name = /([a-z-]+)-\d+\.ogg$/.exec(path)?.[1];
    if (!name) throw new Error(`${path} is not named <recording>-<take>.ogg`);
    urls.set(name, [...(urls.get(name) ?? []), url]);
  }
  return urls;
}

/** Sounds arrive one by one. Until one is here it is simply not heard. */
export class Bank {
  readonly #context: BaseAudioContext;
  readonly #recordings = new Map<string, AudioBuffer[]>();
  readonly #notes = new Map<InstrumentName, Map<number, AudioBuffer>>();
  readonly problems: string[] = [];

  constructor(context: BaseAudioContext) {
    this.#context = context;
  }

  /** Resolves when everything has arrived or failed. See `problems`. */
  async load(): Promise<void> {
    await Promise.all([this.#loadRecordings(), this.#renderInstruments()]);
  }

  /** One of the takes of a recording. `pick` can be any whole number. */
  recording(name: string, pick = 0): AudioBuffer | undefined {
    const takes = this.#recordings.get(name);
    return takes?.[pick % takes.length];
  }

  recordingNames(): string[] {
    return [...this.#recordings.keys()];
  }

  note(instrument: InstrumentName, midi: number): Pitched | undefined {
    const roots = this.#notes.get(instrument);
    if (!roots) return undefined;
    if (INSTRUMENTS[instrument].roots.length === 1) {
      const buffer = roots.values().next().value;
      return buffer && { buffer, rate: 1 };
    }
    let nearest: number | undefined;
    for (const root of roots.keys()) {
      if (nearest === undefined || Math.abs(root - midi) < Math.abs(nearest - midi)) nearest = root;
    }
    if (nearest === undefined) return undefined;
    return { buffer: roots.get(nearest)!, rate: 2 ** ((midi - nearest) / 12) };
  }

  async #loadRecordings(): Promise<void> {
    await Promise.all(
      [...recordingUrls()].map(async ([name, urls]) => {
        try {
          const takes = await Promise.all(
            urls.map(async (url) => {
              const response = await fetch(url);
              if (!response.ok) throw new Error(`HTTP ${response.status}`);
              return this.#context.decodeAudioData(await response.arrayBuffer());
            }),
          );
          this.#recordings.set(name, takes);
        } catch (error) {
          this.problems.push(`recording ${name}: ${String(error)}`);
        }
      }),
    );
  }

  /** The arithmetic takes about a second, so it runs beside the game and not in it. */
  #renderInstruments(): Promise<void> {
    return new Promise((done) => {
      const worker = new Worker(new URL('./render-notes.worker.ts', import.meta.url), { type: 'module' });
      const end = () => {
        worker.terminate();
        done();
      };
      worker.addEventListener('message', ({ data }: MessageEvent<RenderedNote | 'done'>) => {
        if (data === 'done') return end();
        const buffer = this.#context.createBuffer(data.channels.length, data.channels[0]!.length, SAMPLE_RATE);
        data.channels.forEach((channel, i) => buffer.copyToChannel(channel, i));
        const roots = this.#notes.get(data.instrument) ?? new Map<number, AudioBuffer>();
        this.#notes.set(data.instrument, roots.set(data.root, buffer));
      });
      worker.addEventListener('error', (event) => {
        this.problems.push(`instruments: ${event.message}`);
        end();
      });
    });
  }
}
