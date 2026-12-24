/**
 * Keeps count of the voices that are sounding and decides who gives way when there are
 * too many. Plain bookkeeping, so that it can be tested without a browser.
 */
export interface Voice<T> {
  start: number;
  end: number;
  /** A louder or more important voice has more weight. */
  weight: number;
  handle: T;
}

export class VoiceBook<T> {
  readonly #limit: number;
  #voices: Voice<T>[] = [];

  constructor(limit: number) {
    this.#limit = limit;
  }

  /**
   * Asks for room for one more voice. Returns the voices that must stop to make room,
   * or null if every voice that would still be sounding matters more than the new one.
   */
  admit(voice: Voice<T>): T[] | null {
    this.#voices = this.#voices.filter((other) => other.end > voice.start);
    const stopped: T[] = [];
    while (this.#voices.length >= this.#limit) {
      let least = this.#voices[0]!;
      for (const other of this.#voices) if (worth(other, voice.start) < worth(least, voice.start)) least = other;
      if (worth(least, voice.start) > worth(voice, voice.start)) return null;
      stopped.push(least.handle);
      this.#voices.splice(this.#voices.indexOf(least), 1);
    }
    this.#voices.push(voice);
    return stopped;
  }

  /** Forgets every voice and returns them. */
  clear(): T[] {
    const all = this.#voices.map((voice) => voice.handle);
    this.#voices = [];
    return all;
  }

  count(time: number): number {
    return this.#voices.filter((voice) => voice.start <= time && voice.end > time).length;
  }
}

/** A voice near its end has mostly faded, so it is worth little. */
function worth<T>(voice: Voice<T>, time: number): number {
  const length = Math.max(0.01, voice.end - voice.start);
  const left = Math.min(1, Math.max(0, (voice.end - time) / length));
  return voice.weight * left;
}
