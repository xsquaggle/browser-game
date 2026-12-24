/** Building blocks for making instrument sounds from arithmetic. No browser needed. */

export const SAMPLE_RATE = 44_100;
const TAU = Math.PI * 2;

/** One channel of sound, one number per sample. */
export type Samples = Float32Array<ArrayBuffer>;

export function silence(seconds: number): Samples {
  return new Float32Array(Math.ceil(seconds * SAMPLE_RATE));
}

/** Repeatable noise source, 0 up to 1. The same seed always makes the same instrument. */
export function randomFrom(seed: number): () => number {
  let state = (seed * 2_654_435_761) >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 2 ** 32;
  };
}

export function addNoise(out: Samples, level: number, random: () => number, seconds = Infinity): void {
  const end = Math.min(out.length, Math.ceil(seconds * SAMPLE_RATE));
  for (let i = 0; i < end; i++) out[i]! += (random() * 2 - 1) * level;
}

/** Adds a sine that dies away. `decay` is the time in seconds to fall by 60 dB. */
export function addRing(out: Samples, frequency: number, level: number, decay: number, phase = 0): void {
  if (frequency >= SAMPLE_RATE * 0.45) return;
  // A rotating pair of numbers costs far less than a call to Math.sin per sample.
  const angle = (TAU * frequency) / SAMPLE_RATE;
  const shrink = 10 ** (-3 / (decay * SAMPLE_RATE));
  const cos = Math.cos(angle) * shrink;
  const sin = Math.sin(angle) * shrink;
  let re = Math.cos(phase) * level;
  let im = Math.sin(phase) * level;
  for (let i = 0; i < out.length; i++) {
    out[i]! += im;
    const next = re * cos - im * sin;
    im = re * sin + im * cos;
    re = next;
    if ((i & 1023) === 0 && Math.abs(re) + Math.abs(im) < 1e-6) return;
  }
}

/**
 * Adds a sawtooth, or with `width` a pulse, without the harsh digital edge a plain one has.
 * `bend` gives the pitch as a factor over time, for vibrato.
 */
export function addSaw(
  out: Samples,
  frequency: number,
  level: number,
  { phase = 0, width = 0, bend }: { phase?: number; width?: number; bend?: (seconds: number) => number } = {},
): void {
  let position = phase;
  let step = frequency / SAMPLE_RATE;
  for (let i = 0; i < out.length; i++) {
    // The pitch moves slowly, so working it out every 32 samples is plenty.
    if (bend && (i & 31) === 0) step = (frequency * bend(i / SAMPLE_RATE)) / SAMPLE_RATE;
    position += step;
    if (position >= 1) position -= 1;
    let value = 2 * position - 1 - edge(position, step);
    if (width > 0) {
      let other = position + width;
      if (other >= 1) other -= 1;
      value -= 2 * other - 1 - edge(other, step);
    }
    out[i]! += value * level;
  }
}

/** Rounds off the jump of a sawtooth over the two samples around it. */
function edge(position: number, step: number): number {
  if (position < step) {
    const t = position / step;
    return t + t - t * t - 1;
  }
  if (position > 1 - step) {
    const t = (position - 1) / step;
    return t * t + t + t + 1;
  }
  return 0;
}

export type FilterKind = 'low' | 'high' | 'band' | 'peak';

/** A standard two-pole filter, applied in place. `cutoff` may move over time. */
export function filter(
  out: Samples,
  kind: FilterKind,
  cutoff: number | ((seconds: number) => number),
  q = 0.707,
  gain = 0,
): void {
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const moving = typeof cutoff === 'function';
  for (let i = 0; i < out.length; i++) {
    if (i === 0 || (moving && (i & 31) === 0)) {
      const frequency = moving ? cutoff(i / SAMPLE_RATE) : cutoff;
      const w = (TAU * Math.min(frequency, SAMPLE_RATE * 0.45)) / SAMPLE_RATE;
      const cos = Math.cos(w);
      const alpha = Math.sin(w) / (2 * q);
      const amplitude = 10 ** (gain / 40);
      const a0 = kind === 'peak' ? 1 + alpha / amplitude : 1 + alpha;
      if (kind === 'low') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
      else if (kind === 'high') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
      else if (kind === 'band') [b0, b1, b2] = [alpha, 0, -alpha];
      else [b0, b1, b2] = [1 + alpha * amplitude, -2 * cos, 1 - alpha * amplitude];
      b0 /= a0;
      b1 /= a0;
      b2 /= a0;
      a1 = (-2 * cos) / a0;
      a2 = (kind === 'peak' ? 1 - alpha / amplitude : 1 - alpha) / a0;
    }
    const x = out[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
}

/** Multiplies by a curve over time. */
export function shape(out: Samples, curve: (seconds: number) => number): void {
  let from = curve(0);
  for (let start = 0; start < out.length; start += 32) {
    const to = curve((start + 32) / SAMPLE_RATE);
    for (let i = 0; i < 32 && start + i < out.length; i++) out[start + i]! *= from + ((to - from) * i) / 32;
    from = to;
  }
}

/** Rises over `attack` seconds, then dies away towards `rest` with the given 60 dB time. */
export function swell(attack: number, decay = Infinity, rest = 0): (seconds: number) => number {
  return (t) => {
    const rise = t >= attack ? 1 : Math.sin((Math.PI / 2) * (t / attack));
    const fall = decay === Infinity ? 1 : rest + (1 - rest) * 10 ** ((-3 * Math.max(0, t - attack)) / decay);
    return rise * fall;
  };
}

export function mix(out: Samples, other: Samples, level = 1): void {
  for (let i = 0; i < Math.min(out.length, other.length); i++) out[i]! += other[i]! * level;
}

/**
 * A plucked string: a burst of noise runs round a loop as long as one period of the note
 * and loses its brightness on the way. `pick` is where along the string it is plucked.
 */
export function pluckedString(
  frequency: number,
  seconds: number,
  { decay, dullness, pick, softness, random }: { decay: number; dullness: number; pick: number; softness: number; random: () => number },
): Samples {
  const out = silence(seconds);
  const period = SAMPLE_RATE / frequency;
  // The loop filter delays by `dullness` samples. A fraction left over goes to an all-pass filter.
  const wanted = period - dullness;
  const length = Math.floor(wanted - 0.2);
  const fraction = wanted - length;
  const allpass = (1 - fraction) / (1 + fraction);

  const burst = new Float32Array(length);
  let smooth = 0;
  for (let i = 0; i < length; i++) burst[i] = smooth += (random() * 2 - 1 - smooth) * (1 - softness);
  const average = burst.reduce((sum, value) => sum + value, 0) / length;
  const offset = Math.max(1, Math.round(length * pick));
  const line = burst.map((value, i) => value - average - ((burst[(i + length - offset) % length] ?? 0) - average));

  const loss = 10 ** (-3 / (decay * frequency));
  let index = 0, before = 0, allpassIn = 0, allpassOut = 0;
  for (let i = 0; i < out.length; i++) {
    const value = line[index]!;
    out[i] = value;
    const dulled = ((1 - dullness) * value + dullness * before) * loss;
    before = value;
    allpassOut = allpass * (dulled - allpassOut) + allpassIn;
    allpassIn = dulled;
    line[index] = allpassOut;
    index = (index + 1) % length;
  }
  return out;
}

/** Removes any offset, fades both ends and sets the loudest 50 ms to the given level. */
export function finish(out: Samples, loudness: number, fadeOut = 0.03): Samples {
  filter(out, 'high', 28);
  const start = Math.round(0.001 * SAMPLE_RATE);
  for (let i = 0; i < start; i++) out[i]! *= i / start;
  const end = Math.min(out.length, Math.round(fadeOut * SAMPLE_RATE));
  for (let i = 0; i < end; i++) out[out.length - 1 - i]! *= i / end;
  const scale = loudness / (loudestStretch(out) || 1);
  for (let i = 0; i < out.length; i++) out[i]! *= scale;
  return out;
}

/** Root mean square of the loudest 50 ms. */
export function loudestStretch(out: Samples): number {
  const size = Math.round(0.05 * SAMPLE_RATE);
  let loudest = 0;
  for (let start = 0; start < out.length; start += size >> 1) {
    let sum = 0;
    for (let i = start; i < Math.min(out.length, start + size); i++) sum += out[i]! ** 2;
    loudest = Math.max(loudest, sum / size);
  }
  return Math.sqrt(loudest);
}
