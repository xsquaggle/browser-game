/** Advances the generator held in `holder` and returns a number in [0, 1). */
export function nextRandom(holder: { random: number }): number {
  // mulberry32
  holder.random = (holder.random + 0x6d2b79f5) >>> 0;
  let t = holder.random;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
