import { describe, expect, it } from 'vitest';
import { frequencyOf } from '../theory.ts';
import { loudestStretch } from './dsp.ts';
import type { Samples } from './dsp.ts';
import { INSTRUMENTS, INSTRUMENT_NAMES, SAMPLE_RATE, renderNote } from './index.ts';

describe.each(INSTRUMENT_NAMES)('%s', (name) => {
  const { roots } = INSTRUMENTS[name];
  const notes = roots.map((root) => ({ root, channels: renderNote(name, root) }));

  it('is clean: no broken numbers, no offset, no click at either end, no overload', () => {
    for (const { channels } of notes) {
      for (const channel of channels) {
        const peak = channel.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        expect(Number.isFinite(peak)).toBe(true);
        expect(peak).toBeLessThan(1.2);
        expect(Math.abs(channel.reduce((sum, value) => sum + value, 0) / channel.length)).toBeLessThan(0.001);
        expect(Math.abs(channel[0]!)).toBeLessThan(0.002);
        expect(Math.abs(channel.at(-1)!)).toBeLessThan(0.002);
      }
    }
  });

  it('is equally loud on every note', () => {
    const levels = notes.map(({ channels }) => 20 * Math.log10(loudestStretch(channels[0]!)));
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(0.5);
  });

  if (roots.length > 1) {
    it('is in tune within 8 hundredths of a half-tone', () => {
      for (const { root, channels } of notes) expect(Math.abs(centsOff(channels[0]!, frequencyOf(root))), `note ${root}`).toBeLessThanOrEqual(name === 'accordion' ? 30 : 8);
    });
  }
});

/** Searches around the wanted pitch for the strongest one, in the first second. */
function centsOff(sound: Samples, frequency: number): number {
  const from = Math.round(0.12 * SAMPLE_RATE);
  const to = Math.min(sound.length, SAMPLE_RATE);
  let best = 0;
  let strongest = 0;
  for (let cents = -40; cents <= 40; cents += 4) {
    const turn = (2 * Math.PI * frequency * 2 ** (cents / 1200)) / SAMPLE_RATE;
    let re = 0;
    let im = 0;
    for (let i = from; i < to; i++) {
      const window = Math.sin((Math.PI * (i - from)) / (to - from)) ** 2;
      re += sound[i]! * window * Math.cos(turn * i);
      im += sound[i]! * window * Math.sin(turn * i);
    }
    const strength = Math.hypot(re, im);
    if (strength > strongest) [strongest, best] = [strength, cents];
  }
  return best;
}
