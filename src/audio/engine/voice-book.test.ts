import { describe, expect, it } from 'vitest';
import { VoiceBook } from './voice-book.ts';

const voice = (handle: string, start: number, weight: number) => ({ start, end: start + 1, weight, handle });

describe('VoiceBook', () => {
  it('never lets more voices sound than its limit', () => {
    const book = new VoiceBook<string>(8);
    for (let i = 0; i < 500; i++) {
      book.admit(voice(String(i), i * 0.01, (i * 37) % 11));
      expect(book.count(i * 0.01)).toBeLessThanOrEqual(8);
    }
  });

  it('gives a loud voice the place of the quietest one', () => {
    const book = new VoiceBook<string>(2);
    book.admit(voice('loud', 0, 1));
    book.admit(voice('quiet', 0, 0.1));
    expect(book.admit(voice('new', 0.1, 0.8))).toEqual(['quiet']);
  });

  it('turns away a voice that matters less than all the others', () => {
    const book = new VoiceBook<string>(1);
    book.admit(voice('loud', 0, 1));
    expect(book.admit(voice('quiet', 0.1, 0.1))).toBeNull();
  });
});
