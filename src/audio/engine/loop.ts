import type { Channel, Place } from '../places.ts';
import type { Mixer } from './mixer.ts';

/** Seconds over which the end of a loop is blended into its beginning. */
const BLEND = 1.2;

/** A sound that goes on without end, such as the rumble of the belt or the air in the shed. */
export class Loop {
  readonly #context: BaseAudioContext;
  readonly #source: AudioBufferSourceNode;
  readonly #gain: GainNode;
  #level = 0;
  #rate = 1;
  #flutter: { oscillator: OscillatorNode; gain: GainNode; perSecond: number; depth: number } | null = null;

  constructor(context: BaseAudioContext, mixer: Mixer, buffer: AudioBuffer, channel: Channel, place: Place) {
    this.#context = context;
    this.#source = new AudioBufferSourceNode(context, { buffer: seamless(context, buffer), loop: true });
    this.#gain = new GainNode(context, { gain: 0 });
    this.#source.connect(this.#gain).connect(mixer.input(channel, place));
    this.#source.start();
  }

  set(level: number, rate = 1, glide = 0.25): void {
    const now = this.#context.currentTime;
    // Called on every frame, so only a real change is worth telling the browser about.
    if (Math.abs(level - this.#level) > 0.002 || (level === 0 && this.#level !== 0)) {
      this.#gain.gain.setTargetAtTime(level, now, glide);
      this.#level = level;
    }
    if (Math.abs(rate - this.#rate) > 0.004) {
      this.#source.playbackRate.setTargetAtTime(rate, now, 0.1);
      this.#rate = rate;
    }
  }

  /** Makes it swell and sink this many times a second, by up to `depth` either way, as something out of balance does. */
  flutter(perSecond: number, depth: number): void {
    const now = this.#context.currentTime;
    if (!this.#flutter) {
      const oscillator = new OscillatorNode(this.#context, { frequency: 0 });
      const gain = new GainNode(this.#context, { gain: 0 });
      oscillator.connect(gain).connect(this.#gain.gain);
      oscillator.start();
      this.#flutter = { oscillator, gain, perSecond: 0, depth: 0 };
    }
    const flutter = this.#flutter;
    if (Math.abs(perSecond - flutter.perSecond) > 0.02) {
      flutter.oscillator.frequency.setTargetAtTime(perSecond, now, 0.1);
      flutter.perSecond = perSecond;
    }
    if (Math.abs(depth - flutter.depth) > 0.001 || (depth === 0 && flutter.depth !== 0)) {
      flutter.gain.gain.setTargetAtTime(depth, now, 0.1);
      flutter.depth = depth;
    }
  }
}

/** Blends the last stretch into the first, so that the loop has no seam. */
function seamless(context: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
  const blend = Math.floor(Math.min(BLEND, buffer.duration / 4) * buffer.sampleRate);
  const length = buffer.length - blend;
  const out = context.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const from = buffer.getChannelData(channel);
    const to = out.getChannelData(channel);
    to.set(from.subarray(0, length));
    for (let i = 0; i < blend; i++) {
      // Two unrelated stretches of noise keep their loudness when their powers add up to one.
      const angle = (Math.PI / 2) * (i / blend);
      to[i] = from[i]! * Math.sin(angle) + from[length + i]! * Math.cos(angle);
    }
  }
  return out;
}
