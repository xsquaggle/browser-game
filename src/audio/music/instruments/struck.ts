/** Things that are struck or plucked: comb, bars, strings. */
import { addNoise, addRing, filter, finish, mix, pluckedString, shape, silence, swell } from './dsp.ts';
import { spread } from './instrument.ts';
import type { Instrument } from './instrument.ts';

/** Higher notes die away sooner, as they do on a real instrument. */
const ringTime = (frequency: number, atMiddleC: number) => atMiddleC * (261.6 / frequency) ** 0.45;

/**
 * The music box in the carriage. A steel tooth, clamped at one end, has overtones far
 * from the harmonic ones, and a pin that lets go of it clicks.
 */
export const musicBox: Instrument = {
  roots: spread(66, 98, 4),
  release: null,
  render(frequency, random) {
    const out = silence(2.6);
    const ring = ringTime(frequency, 3.4);
    addRing(out, frequency, 1, ring);
    addRing(out, frequency * 1.0016, 0.35, ring * 0.8, 1);
    addRing(out, frequency * 2.004, 0.1, ring * 0.5);
    addRing(out, frequency * 6.27, 0.17, ring * 0.16);
    addRing(out, frequency * 17.55, 0.05, ring * 0.05);
    const click = silence(0.02);
    addNoise(click, 0.35, random);
    filter(click, 'band', 3400, 1.2);
    shape(click, swell(0.0005, 0.015));
    mix(out, click);
    return [finish(out, 0.2, 0.4)];
  },
};

/** Steel bars over wooden boxes: rounder than the music box. Grass grows to this. */
export const celesta: Instrument = {
  roots: spread(74, 98, 4),
  release: null,
  render(frequency, random) {
    const out = silence(2);
    const ring = ringTime(frequency, 2.8);
    addRing(out, frequency, 1, ring);
    addRing(out, frequency * 2.76, 0.16, ring * 0.35);
    addRing(out, frequency * 5.4, 0.06, ring * 0.14);
    // The box under each bar answers with the plain note.
    addRing(out, frequency * 0.9985, 0.3, ring * 0.4, 0.6);
    const felt = silence(0.03);
    addNoise(felt, 0.2, random);
    filter(felt, 'low', 1800);
    shape(felt, swell(0.001, 0.02));
    mix(out, felt);
    return [finish(out, 0.2, 0.3)];
  },
};

/** A wooden bar with a tube below it. The Planter's part, and the tuned knock inside machines. */
export const marimba: Instrument = {
  roots: spread(50, 86, 4),
  release: null,
  render(frequency, random) {
    const out = silence(1.1);
    const ring = ringTime(frequency, 1.1);
    addRing(out, frequency, 1, ring);
    addRing(out, frequency * 3.93, 0.2, ring * 0.22);
    addRing(out, frequency * 9.2, 0.07, ring * 0.07);
    const mallet = silence(0.025);
    addNoise(mallet, 0.4, random);
    filter(mallet, 'low', 1200);
    shape(mallet, swell(0.001, 0.02));
    mix(out, mallet);
    return [finish(out, 0.2, 0.2)];
  },
};

/** Plucked double bass. The Crimper's part. */
export const bass: Instrument = {
  roots: spread(33, 57, 4),
  release: 0.12,
  render(frequency, random) {
    const out = pluckedString(frequency, 2.2, { decay: 2.6, dullness: 0.5, pick: 0.22, softness: 0.72, random });
    // Small loudspeakers lose the lowest octave, so the second harmonic gets some help.
    addRing(out, frequency, 0.34, 1.3);
    addRing(out, frequency * 2, 0.12, 0.7);
    filter(out, 'peak', 105, 1.1, 4);
    filter(out, 'peak', 720, 1.4, 3);
    filter(out, 'low', 2600);
    return [finish(out, 0.2, 0.3)];
  },
};

/** A small plucked string with a bright box, somewhere between a mandolin and a harp. */
export const plucked: Instrument = {
  roots: spread(55, 87, 4),
  release: 0.25,
  render(frequency, random) {
    // A short string goes round its loop more often, so it must lose less each time.
    const dullness = 0.32 * Math.min(1, 330 / frequency);
    const out = pluckedString(frequency, 1.6, { decay: 1.7, dullness, pick: 0.14, softness: 0.35, random });
    // Courses of two strings, never quite in tune with each other.
    mix(out, pluckedString(frequency * 1.0022, 1.6, { decay: 1.5, dullness, pick: 0.17, softness: 0.4, random }), 0.7);
    filter(out, 'high', 130);
    filter(out, 'peak', 420, 1.5, 4);
    filter(out, 'peak', 2300, 1.2, 3);
    filter(out, 'low', 6800);
    return [finish(out, 0.2, 0.3)];
  },
};
