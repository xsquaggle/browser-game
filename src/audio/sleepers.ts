/** The passengers of the night carriage, who are asleep. Knows no browser, so it can be tested. */

export interface Breath {
  recording: 'breath' | 'snore';
  take: number;
  /** Audio time. */
  time: number;
  strength: number;
  rate: number;
  pan: number;
}

const SLEEPERS = 10;
/** Every fifth of them snores. */
const SNORES = 5;
/** Seconds from one breath to the next, for the quickest sleeper and the slowest. */
const PERIOD = [4.2, 5.6] as const;

/**
 * Each has a pace of their own, so the pattern does not come round. Of the ways to spread the paces and the first
 * breaths, this one leaves the shortest gaps: at most two seconds in ten minutes.
 */
const sleepers = Array.from({ length: SLEEPERS }, (_, i) => {
  const place = ((i * 3) % SLEEPERS) / (SLEEPERS - 1);
  return {
    recording: i % SNORES === 2 ? ('snore' as const) : ('breath' as const),
    period: PERIOD[0] + (PERIOD[1] - PERIOD[0]) * place,
    // Long legs and short ones: a slow sleeper also breathes a little lower.
    rate: 1.12 - 0.3 * place,
    pan: -0.7 + (1.4 * i) / (SLEEPERS - 1),
    // The two in the middle sit nearest.
    strength: 1 - 0.09 * Math.abs(i - (SLEEPERS - 1) / 2),
  };
});

export class Sleepers {
  #next: number[] = [];

  /** The breaths that begin between now and `ahead` seconds later. Call it on every frame while they are heard. */
  breathe(now: number, ahead: number): Breath[] {
    if (this.#next.length === 0) this.#next = sleepers.map(({ period }, i) => now + (period * ((i * 3 + 3) % SLEEPERS)) / SLEEPERS);
    const breaths: Breath[] = [];
    for (const [i, { period, recording, rate, pan, strength }] of sleepers.entries()) {
      const time = this.#next[i]!;
      if (time > now + ahead) continue;
      breaths.push({ recording, take: i, time: Math.max(now, time), strength, rate, pan });
      this.#next[i] = Math.max(now, time) + period;
    }
    return breaths;
  }

  /** Nobody listens any more. */
  leave(): void {
    this.#next = [];
  }
}
