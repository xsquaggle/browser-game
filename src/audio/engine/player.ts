import type { Channel, Place } from '../places.ts';
import type { Mixer } from './mixer.ts';
import { VoiceBook } from './voice-book.ts';

/** Voices that share one limit, so that a busy factory cannot silence the tune. */
export type Group = 'music' | 'machines' | 'cues';
const LIMITS: Readonly<Record<Group, number>> = { music: 48, machines: 48, cues: 14 };

/** Seconds for a voice to vanish when it has to make room. Any shorter and it clicks. */
const CUT = 0.012;

export interface Play {
  buffer: AudioBuffer;
  /** Audio time. A moment that has just passed plays at once. */
  time: number;
  gain: number;
  group: Group;
  channel: Channel;
  place: Place;
  pan?: number;
  rate?: number;
  /** Ends the sound early, fading over `release`. */
  hold?: { seconds: number; release: number };
  /** With `hold`: runs down meanwhile, to this share of its speed and loudness. */
  slowsTo?: number;
  /** How much it matters when voices run out. Its gain, if not given. */
  weight?: number;
}

interface Sounding {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export class Player {
  readonly #context: BaseAudioContext;
  readonly #mixer: Mixer;
  readonly #books: Record<Group, VoiceBook<Sounding>>;
  /** Voices started and voices refused, for checks. */
  readonly counts = { played: 0, refused: 0, cut: 0 };

  constructor(context: BaseAudioContext, mixer: Mixer) {
    this.#context = context;
    this.#mixer = mixer;
    this.#books = {
      music: new VoiceBook(LIMITS.music),
      machines: new VoiceBook(LIMITS.machines),
      cues: new VoiceBook(LIMITS.cues),
    };
  }

  play({ buffer, time, gain, group, channel, place, pan = 0, rate = 1, hold, slowsTo, weight = gain }: Play): void {
    if (gain <= 0.0005) return;
    const start = Math.max(time, this.#context.currentTime);
    const natural = buffer.duration / rate;
    const end = start + (hold ? Math.min(natural, hold.seconds + hold.release * 3) : natural);

    const source = new AudioBufferSourceNode(this.#context, { buffer, playbackRate: rate });
    const level = new GainNode(this.#context, { gain });
    const stopped = this.#books[group].admit({ start, end, weight, handle: { source, gain: level } });
    if (!stopped) {
      this.counts.refused++;
      return;
    }
    for (const voice of stopped) this.#cut(voice, start);

    source.connect(level);
    let last: AudioNode = level;
    if (pan !== 0) {
      last = new StereoPannerNode(this.#context, { pan: Math.max(-1, Math.min(1, pan)) });
      level.connect(last);
    }
    last.connect(this.#mixer.input(channel, place));
    source.addEventListener('ended', () => last.disconnect(), { once: true });

    source.start(start);
    if (hold && slowsTo !== undefined) {
      for (const [param, value] of [[source.playbackRate, rate], [level.gain, gain]] as const) {
        param.setValueAtTime(value, start);
        param.linearRampToValueAtTime(value * slowsTo, start + hold.seconds);
      }
    }
    if (hold && start + hold.seconds < start + natural) {
      level.gain.setTargetAtTime(0, start + hold.seconds, hold.release / 2.5);
      source.stop(end);
    }
    this.counts.played++;
  }

  /** Lets every voice of a group fade, for a belt that has stopped or a save that was loaded. */
  release(group: Group, seconds: number): void {
    const now = this.#context.currentTime;
    for (const voice of this.#books[group].clear()) {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(0, now, seconds / 4);
      voice.source.stop(now + seconds * 1.5);
    }
  }

  sounding(group: Group): number {
    return this.#books[group].count(this.#context.currentTime);
  }

  #cut({ source, gain }: Sounding, time: number): void {
    this.counts.cut++;
    gain.gain.cancelScheduledValues(time);
    gain.gain.setTargetAtTime(0, time, CUT / 4);
    source.stop(time + CUT * 1.5);
  }
}
