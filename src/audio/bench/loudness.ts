/** Measures finished sound the way broadcasters do, after ITU-R BS.1770. */

/** Loudness in LUFS. Silence is -Infinity. Expects 48,000 samples a second. */
export function loudness(channels: readonly Float32Array[]): number {
  const weighted = channels.map(weigh);
  const length = weighted[0]!.length;
  // A sound shorter than one block of 0.4 seconds is measured as one block.
  const size = Math.min(length, 19_200);
  const hop = Math.max(1, Math.floor(size / 4));
  const powers: number[] = [];
  for (let start = 0; start + size <= length; start += hop) {
    let power = 0;
    for (const channel of weighted) {
      for (let i = start; i < start + size; i++) power += channel[i]! ** 2;
    }
    powers.push(power / 19_200);
  }
  const mean = (list: number[]) => list.reduce((sum, power) => sum + power, 0) / list.length;
  const toLufs = (power: number) => -0.691 + 10 * Math.log10(power);
  const audible = powers.filter((power) => toLufs(power) > -70);
  if (audible.length === 0) return -Infinity;
  const gate = toLufs(mean(audible)) - 10;
  return toLufs(mean(audible.filter((power) => toLufs(power) > gate)));
}

export function peak(channels: readonly Float32Array[]): number {
  let highest = 0;
  for (const channel of channels) for (const value of channel) highest = Math.max(highest, Math.abs(value));
  return highest;
}

export function decibels(level: number): number {
  return 20 * Math.log10(level);
}

/** Root mean square of a stretch, in decibels below full scale. */
export function level(channels: readonly Float32Array[], from = 0, to = Infinity): number {
  let sum = 0;
  let count = 0;
  for (const channel of channels) {
    const end = Math.min(channel.length, Math.floor(to));
    for (let i = Math.floor(from); i < end; i++) sum += channel[i]! ** 2;
    count += Math.max(0, end - Math.floor(from));
  }
  return 10 * Math.log10(sum / Math.max(1, count));
}

/** The two filters of the standard: the head raises the treble, and bass counts for less. */
function weigh(input: Float32Array): Float32Array {
  const shelf = biquad(input, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
  return biquad(shelf, 1, -2, 1, -1.99004745483398, 0.99007225036621);
}

function biquad(input: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number): Float32Array {
  const out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}
