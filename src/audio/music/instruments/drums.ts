/** The rhythm section. One sound each, played as it is. */
import { SAMPLE_RATE, addNoise, addRing, filter, finish, mix, shape, silence, swell } from './dsp.ts';
import type { Instrument } from './instrument.ts';

const ONE = [60];

/** A big soft drum, felt more than heard. */
export const drum: Instrument = {
  roots: ONE,
  release: null,
  render(_frequency, random) {
    const out = silence(0.55);
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      // Lands on D, the home note of the tune.
      phase += (73.4 * (1 + 0.9 * Math.exp(-t / 0.018))) / SAMPLE_RATE;
      out[i] = Math.sin(2 * Math.PI * phase);
    }
    shape(out, swell(0.002, 0.42));
    const skin = silence(0.05);
    addNoise(skin, 0.5, random);
    filter(skin, 'low', 900);
    shape(skin, swell(0.001, 0.035));
    mix(out, skin, 0.7);
    return [finish(out, 0.2, 0.1)];
  },
};

/** A wire brush on a snare drum, which is also a puff of steam. */
export const brush: Instrument = {
  roots: ONE,
  release: null,
  render(_frequency, random) {
    const out = silence(0.3);
    addNoise(out, 0.6, random);
    filter(out, 'band', 3300, 0.6);
    filter(out, 'high', 900);
    shape(out, swell(0.012, 0.2));
    const wires = silence(0.12);
    addNoise(wires, 0.5, random);
    filter(wires, 'high', 5200);
    shape(wires, swell(0.002, 0.08));
    mix(out, wires, 0.6);
    addRing(out, 196, 0.12, 0.09);
    return [finish(out, 0.14, 0.05)];
  },
};

/** The short closing hiss between the beats. */
export const hiss: Instrument = {
  roots: ONE,
  release: null,
  render(_frequency, random) {
    const out = silence(0.09);
    addNoise(out, 0.6, random);
    filter(out, 'high', 6200);
    shape(out, swell(0.003, 0.055));
    return [finish(out, 0.1, 0.02)];
  },
};

/** A triangle marks where the tune begins again. */
export const triangle: Instrument = {
  roots: ONE,
  release: null,
  render() {
    const out = silence(1.8);
    for (const [ratio, level, ring] of [[1, 0.5, 1.8], [2.41, 1, 1.5], [4.07, 0.7, 1.1], [5.93, 0.5, 0.7]] as const) {
      addRing(out, 1174.7 * ratio, level, ring, ratio);
    }
    return [finish(out, 0.12, 0.3)];
  },
};
