import { PLAIN } from './cast.ts';
import type { Mood, Voice } from './cast.ts';
import { CONDITIONS, conditions, holding, moodFor } from './conditions.ts';
import type { Condition, ConditionRule, Manner } from './conditions.ts';
import { lines } from './lines.ts';
import type { Notice, Outlook } from './outlook.ts';

/** Something a passenger says now. */
export interface Remark {
  readonly condition: Condition;
  readonly voice: Voice;
  /** What that passenger does while saying it. */
  readonly mood: Mood;
  readonly words: string;
  /** How long it takes to read, so how long to show it. */
  readonly seconds: number;
}

/**
 * How often anyone speaks. `quiet`: seconds of silence that must have passed since the last line
 * ended. `again`: seconds before the same subject may come up again, and longer each time it does.
 */
export const PACE: Readonly<Record<Manner, { quiet: number; again: number }>> = {
  once: { quiet: 0.3, again: Infinity },
  'at-once': { quiet: 0.6, again: 25 },
  trouble: { quiet: 9, again: 35 },
  remark: { quiet: 13, again: 60 },
};
/** The same words are not heard twice within this many seconds. */
export const SAME_WORDS_AGAIN = 300;
/** A condition that has not held for this many seconds counts as new when it comes back. */
const FORGOTTEN = 90;

const URGENCY: readonly Manner[] = ['once', 'at-once', 'trouble', 'remark'];

interface Line {
  voice: Voice;
  words: string;
  saidAt: number;
}

/** What several conditions are about: how often it came up lately, and when last. */
interface Subject {
  times: number;
  saidAt: number;
  heldAt: number;
}

/**
 * Decides which passenger speaks, and when. One line at a time, the most pressing first. Among
 * equally pressing ones, whatever has come up least. A trouble is first put in a passing remark,
 * and the second time in plain words, by the cap or the curlers, who know what land wants.
 */
export class Chatter {
  readonly #random: () => number;
  readonly #lines: Readonly<Record<Condition, Line[]>>;
  readonly #saidAt = new Map<Condition, number>();
  readonly #subjects = new Map<string, Subject>();
  #now = 0;
  #silentSince = -Infinity;
  /** Who spoke last, the latest first. */
  #recent: Voice[] = [];

  constructor(random: () => number = Math.random) {
    this.#random = random;
    this.#lines = Object.fromEntries(
      CONDITIONS.map((condition) => [
        condition,
        // In the order they are written in, so that the first line under a trouble is heard first.
        (Object.entries(lines[condition]) as [Voice, readonly string[]][]).flatMap(([voice, all]) =>
          all.map((words) => ({ voice, words, saidAt: -Infinity }))),
      ]),
    ) as unknown as Record<Condition, Line[]>;
  }

  /** Lets time pass. */
  wait(seconds: number): void {
    this.#now += seconds;
  }

  /** Tells the passengers what has happened. Returns what one of them says about it, if anyone does. */
  notice(outlook: Outlook, notice: Notice): Remark | null {
    const silence = this.#now - this.#silentSince;
    const candidates = holding(outlook, notice).filter((condition) => {
      const { manner, again = PACE[manner].again }: ConditionRule = conditions[condition];
      const subject = this.#subject(condition);
      // Gone for a while and back again: that is news.
      if (this.#now - subject.heldAt > FORGOTTEN && manner !== 'once') subject.times = 0;
      subject.heldAt = this.#now;
      const patience = again * (1 + Math.max(0, subject.times - 1) / 2);
      return silence >= PACE[manner].quiet && (subject.saidAt === -Infinity || this.#now - subject.saidAt >= patience);
    });
    const urgency = (condition: Condition) => URGENCY.indexOf(conditions[condition].manner);
    const times = (condition: Condition) => this.#subject(condition).times;
    const last = (condition: Condition) => this.#saidAt.get(condition) ?? -Infinity;
    candidates.sort((a, b) => urgency(a) - urgency(b) || times(a) - times(b) || last(a) - last(b));

    for (const condition of candidates) {
      const line = this.#choose(condition);
      if (line) return this.#say(condition, line);
    }
    return null;
  }

  #subject(condition: Condition): Subject {
    const { subject: name = condition }: ConditionRule = conditions[condition];
    let subject = this.#subjects.get(name);
    if (!subject) this.#subjects.set(name, (subject = { times: 0, saidAt: -Infinity, heldAt: this.#now }));
    return subject;
  }

  #choose(condition: Condition): Line | undefined {
    const unheard = this.#lines[condition].filter((line) => this.#now - line.saidAt >= SAME_WORDS_AGAIN);
    const { manner, inOrder }: ConditionRule = conditions[condition];
    if (inOrder) return unheard[0];
    if (manner !== 'once' && manner !== 'remark' && this.#subject(condition).times === 1) {
      const plain = unheard.find(({ voice }) => PLAIN.includes(voice));
      if (plain) return plain;
    }
    // Whoever has been quiet longest gets a word in, as far as the lines allow.
    let choice = unheard;
    for (const voice of this.#recent) {
      const others = choice.filter((line) => line.voice !== voice);
      if (others.length === 0) break;
      choice = others;
    }
    const first = manner === 'trouble' && this.#subject(condition).times === 0;
    return first ? choice[0] : choice[Math.floor(this.#random() * choice.length)];
  }

  #say(condition: Condition, line: Line): Remark {
    const { voice, words } = line;
    const seconds = 1.4 + 0.3 * words.split(' ').length;
    line.saidAt = this.#now;
    this.#recent = [voice, ...this.#recent].slice(0, 3);
    this.#silentSince = this.#now + seconds;
    this.#saidAt.set(condition, this.#now);
    const subject = this.#subject(condition);
    subject.times++;
    subject.saidAt = this.#now;
    return { condition, voice, mood: moodFor(condition), words, seconds };
  }
}
