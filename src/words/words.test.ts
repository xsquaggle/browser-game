import { describe, expect, it } from 'vitest';
import { manifest } from '../content/manifest.ts';
import * as all from './index.ts';
import { fill } from './fill.ts';
import { VOICES } from './passengers/cast.ts';
import type { Voice } from './passengers/cast.ts';
import { CONDITIONS } from './passengers/conditions.ts';
import { lines } from './passengers/lines.ts';

const said = CONDITIONS.flatMap((condition) =>
  (Object.entries(lines[condition]) as [Voice, readonly string[]][]).flatMap(([voice, all]) =>
    all.map((words) => ({ condition, voice, words }))));

describe('passenger lines', () => {
  it.each(said)('$condition, $voice: $words', ({ words }) => {
    expect(words.split(/\s+/).length, 'six words at most').toBeLessThanOrEqual(6);
    expect(words).toMatch(/^[A-Z(].*[.!?)]$/);
  });

  it('never says the same thing in two places', () => {
    const all = said.map(({ words }) => words.toLowerCase());
    expect(all.filter((words, i) => all.indexOf(words) !== i)).toEqual([]);
  });

  it('gives everyone something to say', () => {
    for (const voice of VOICES) expect(said.filter((line) => line.voice === voice).length).toBeGreaterThan(5);
  });
});

/** Every text in a nested object, with the way to it. `when` is a note for programmers. */
function texts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return path.endsWith('.when') ? [] : [[path, value]];
  return Object.entries(value as object).flatMap(([key, inner]) => texts(inner, `${path}.${key}`));
}
const words = (text: string) => text.split(/\s+/).length;

const {
  credits, endingLines, arrivalCard, labels, laterLessons, lessonCard, lessonPage, lessons, map, newJourney, noWebGL, notices, passengerPlaques, plaques,
  postcards, prospects, saveChoices, saveNotices, shelves, signs, sleeperPlaques, stations,
} = all;
const named = manifest.flatMap(({ id, name, description }) =>
  Object.entries({ name, description }).flatMap(([field, text]) => (typeof text === 'string' ? [[`${id}.${field}`, text] as [string, string]] : [])));

const company = texts({ notices, saveNotices, newJourney, noWebGL });
const short = texts({ labels, saveChoices, shelves });
const onPlaques = texts({ plaques, passengerPlaques, sleeperPlaques });
const taught = Object.entries({ ...lessons, ...laterLessons });
const onLessons = texts({ lessons, laterLessons, lessonCard, lessonPage, prospects });
const everything = [...company, ...short, ...named, ...onPlaques, ...onLessons, ...texts({ arrivalCard, credits, endingLines, map, postcards, signs, stations }), ...said.map((line) => [line.condition, line.words] as const)];

describe('everything the player reads', () => {
  it('never says what the passengers must not hear, or what the bible rules out', () => {
    const banned = /\b(factory|conveyor|belt|player|click|level up|game over|oops)\b/i;
    expect(everything.filter(([, text]) => banned.test(text))).toEqual([]);
  });

  it('borrows from no real railway', () => {
    const real = /mind the gap|getting there|age of the train|take the strain|wrong kind of|orient express|pullman|flying scotsman|siberia|british rail|great western|great northern|lner|gwr|amtrak/i;
    expect(everything.filter(([, text]) => real.test(text))).toEqual([]);
  });

  it('uses typographic care', () => {
    const careless = / {2}|\.\.\.|—|\s$|^\s|!!/;
    expect(everything.filter(([, text]) => careless.test(text))).toEqual([]);
  });

  it.each(company)('notice %s is short', (path, text) => {
    expect(words(text)).toBeLessThanOrEqual(path.endsWith('.title') ? 7 : 24);
  });

  it('keeps anything that may be a button within 24 characters', () => {
    const { ticketReasons, losses, refusals, stationAims, title, shafts, night, ...rest } = labels;
    const { slow, fast, gain, loss, ...lever } = shafts;
    const { verdicts, ...berths } = night;
    const long = texts({ ...rest, lever, berths, saveChoices, shelves }).filter(([, text]) => text.replace(/\{\w+\}/g, '0000').length > 24);
    expect(long).toEqual([]);
    for (const [, text] of texts({ ticketReasons, losses, refusals, stationAims, verdicts, shafts: { slow, fast, gain, loss } })) expect(words(text)).toBeLessThanOrEqual(10);
    expect(title.name).toBe('The Stationary Express');
  });
});

describe('the lessons', () => {
  it.each(taught)('%s fits on its card', (_, { todo, why }) => {
    expect(words(todo)).toBeLessThanOrEqual(6);
    expect(words(why)).toBeLessThanOrEqual(16);
    for (const text of [todo, why]) expect(text).toMatch(/^[A-Z{].*\.$/);
  });

  it('are told apart by their first line', () => {
    expect(new Set(taught.map(([, { todo }]) => todo)).size).toBe(taught.length);
  });
});

describe('names and descriptions', () => {
  it.each(named)('%s fits on its label', (path, text) => {
    expect(text.length).toBeLessThanOrEqual(path.endsWith('.name') ? 16 : 100);
    if (path.endsWith('.description')) expect(text).toMatch(/^[A-Z].*\.$/);
  });

  it.each(onPlaques)('%s fits on its plaque', (path, text) => {
    expect(text.length).toBeLessThanOrEqual(path.endsWith('.name') ? 16 : 90);
    if (!path.endsWith('.name')) expect(text).toMatch(/^[A-Z].*\.$/);
  });

  it('uses every name once', () => {
    const names = [...named, ...onPlaques].filter(([path]) => path.endsWith('.name')).map(([, text]) => text.toLowerCase());
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });
});

describe('the ending', () => {
  it('says very little, and ends on Nearly', () => {
    expect(endingLines.length).toBeLessThanOrEqual(6);
    for (const { words: text } of endingLines) expect(words(text)).toBeLessThanOrEqual(6);
    expect(endingLines.at(-1)?.words).toBe('Nearly.');
  });
});

describe('fill', () => {
  it('fills every gap, and refuses to leave one open', () => {
    expect(fill('Bay {n}, {run}', { n: 3, run: 'floor' })).toBe('Bay 3, floor');
    expect(() => fill('Bay {n}', {})).toThrow('{n}');
  });
});
