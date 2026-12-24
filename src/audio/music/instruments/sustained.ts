/** Things that are blown, bowed or squeezed. */
import { SAMPLE_RATE, addNoise, addSaw, filter, finish, mix, shape, silence, swell } from './dsp.ts';
import { spread } from './instrument.ts';
import type { Instrument } from './instrument.ts';

const HELD = 3.4;

/** Vibrato that sets in once a note has settled. `depth` in half-tones. */
function vibrato(rate: number, depth: number, delay: number, phase: number): (seconds: number) => number {
  return (t) => {
    const amount = Math.min(1, Math.max(0, (t - delay) / 0.5));
    return 2 ** ((Math.sin(2 * Math.PI * rate * t + phase) * depth * amount) / 12);
  };
}

/**
 * Clarinet: a tube closed at one end, so the odd harmonics lead. The Shepherd's part,
 * which carries the melody once there are sheep.
 */
export const clarinet: Instrument = {
  roots: spread(55, 83, 4),
  release: 0.09,
  render(frequency, random) {
    const out = silence(HELD);
    const bend = vibrato(4.9, 0.11, 0.35, random() * 6);
    const settle = (t: number) => bend(t) * (1 - 0.006 * Math.exp(-t / 0.025));
    const step = (2 * Math.PI) / SAMPLE_RATE;
    let phase = 0;
    let speed = frequency;
    const count = Math.min(17, Math.floor((SAMPLE_RATE * 0.42) / frequency));
    const levels = Array.from({ length: count }, (_, i) => {
      const n = i + 1;
      const odd = n % 2 === 1;
      return ((odd ? 1 : 0.07 + 0.02 * n) / n ** 1.15) * Math.exp(-(n * frequency) / 5200);
    });
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      if ((i & 31) === 0) speed = frequency * settle(t);
      phase += speed * step;
      // Each harmonic from the one before, by the rule for cosines of multiples.
      const twice = 2 * Math.cos(phase);
      const bright = 1 - Math.exp(-t / 0.06);
      let previous = 0;
      let current = Math.sin(phase);
      let sum = 0;
      let share = 1;
      for (let n = 0; n < count; n++) {
        sum += current * levels[n]! * share;
        const next = twice * current - previous;
        previous = current;
        current = next;
        share *= 0.72 + 0.28 * bright;
      }
      out[i] = sum;
    }
    const breath = silence(HELD);
    addNoise(breath, 0.05, random);
    filter(breath, 'band', Math.min(6000, frequency * 3), 0.8);
    mix(out, breath);
    shape(out, swell(0.045, 9, 0.75));
    return [finish(out, 0.2, 0.1)];
  },
};

/** The voice underneath: a bassoon, whose tube favours the same two bands on every note. */
export const bassoon: Instrument = {
  roots: spread(38, 70, 4),
  release: 0.08,
  render(frequency, random) {
    const out = silence(HELD);
    addSaw(out, frequency, 0.5, { bend: vibrato(5.2, 0.09, 0.3, random() * 6), phase: random() });
    addNoise(out, 0.012, random);
    filter(out, 'peak', 470, 2.4, 11);
    filter(out, 'peak', 1180, 2.6, 7);
    filter(out, 'low', (t) => 700 + 1700 * (1 - Math.exp(-t / 0.05)));
    shape(out, swell(0.035, 8, 0.7));
    return [finish(out, 0.2, 0.1)];
  },
};

/**
 * Accordion: three reeds per note, one of them tuned a little sharp so that they beat.
 * The bellows of the Weather Loft drive it.
 */
export const accordion: Instrument = {
  roots: spread(50, 82, 4),
  release: 0.11,
  render(frequency, random) {
    const side = (sharp: number) => {
      const out = silence(HELD);
      addSaw(out, frequency, 0.4, { width: 0.34, phase: random() });
      addSaw(out, frequency * sharp, 0.4, { width: 0.3, phase: random() });
      addSaw(out, frequency / 2, 0.16, { width: 0.42, phase: random() });
      filter(out, 'peak', 900, 1.1, 5);
      filter(out, 'low', (t) => 1500 + 1700 * (1 - Math.exp(-t / 0.12)));
      shape(out, swell(0.05, 14, 0.8));
      return finish(out, 0.17, 0.1);
    };
    // Beats four times a second whatever the note, a little apart left and right.
    return [side(1 + 3.7 / frequency), side(1 + 4.3 / frequency)];
  },
};

/** A small string section: six players, none quite together. */
export const strings: Instrument = {
  roots: spread(50, 82, 4),
  release: 0.45,
  render(frequency, random) {
    const side = () => {
      const out = silence(4.4);
      for (let player = 0; player < 4; player++) {
        const drift = 1 + (random() - 0.5) * 0.0085;
        const shake = vibrato(4.6 + random() * 1.4, 0.13 + random() * 0.08, 0.15 + random() * 0.4, random() * 6);
        addSaw(out, frequency * drift, 0.25, { bend: shake, phase: random() });
      }
      const bow = silence(4.4);
      addNoise(bow, 0.03, random);
      filter(bow, 'band', 3200, 0.7);
      mix(out, bow);
      filter(out, 'peak', 480, 1.2, 3);
      filter(out, 'peak', 1500, 1.6, 2);
      filter(out, 'low', 3300);
      filter(out, 'low', 5200);
      shape(out, swell(0.34));
      return finish(out, 0.17, 0.3);
    };
    return [side(), side()];
  },
};

/** Muted brass: the louder it is blown, the brighter it gets. The Village Press's part. */
export const brass: Instrument = {
  roots: spread(50, 78, 4),
  release: 0.07,
  render(frequency, random) {
    const out = silence(1.8);
    const scoop = (t: number) => 1 - 0.022 * Math.exp(-t / 0.03);
    addSaw(out, frequency, 0.4, { bend: scoop, phase: random() });
    addSaw(out, frequency * 1.003, 0.35, { bend: scoop, phase: random() });
    filter(out, 'low', (t) => 500 + 3600 * Math.exp(-((t - 0.06) ** 2) / 0.012) + 900 * Math.exp(-t / 0.7), 0.9);
    // The mute: a narrow band sings and what lies below it is thinned out.
    filter(out, 'peak', 1550, 2.2, 8);
    filter(out, 'high', 190);
    shape(out, swell(0.022, 2.6, 0.25));
    return [finish(out, 0.2, 0.15)];
  },
};
