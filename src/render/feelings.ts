/**
 * What every passenger feels at the moment, worked out from what goes past the window.
 *
 * What lasts (waiting, looking, bored, asleep) follows from the state alone, so it is right as soon as a game
 * has loaded. What passes (applause, a hat that goes up) is set off by events, and they never do it in step.
 */
import type { Hat } from '../models/parts/hats.ts';
import { BARE, cellCount, MAIN, TICKS_PER_SECOND } from '../sim/index.ts';
import type { Arrival, ReadonlyState, SectionSeen, SimEvent } from '../sim/index.ts';
import { MOODS } from '../techart/moods.ts';
import type { Mood } from '../techart/moods.ts';

/** Who sits on which floor, from the left. Two to a window, and every window is its own small scene. */
const BENCHES: readonly (readonly Hat[])[] = [
  ['scarf', 'bobble', 'turban', 'cornette', 'topper', 'sailor', 'wide-brim', 'bowler', 'feather', 'cap'],
  ['cornette', 'feather', 'wide-brim', 'boater', 'scarf', 'cap', 'bobble', 'turban', 'sailor', 'pillbox'],
  ['bowler', 'sailor', 'pillbox', 'cap', 'turban', 'feather', 'wide-brim', 'boater', 'scarf', 'bobble'],
];
/** Hats that come off. The others are tied, pinned, wound or pulled on. */
const LIFTS: ReadonlySet<Hat> = new Set<Hat>(['topper', 'bowler', 'boater', 'wide-brim', 'feather', 'cap']);

/** Who begins, when all of them clap or wave: the child in the middle of the player's own carriage. */
const FIRST = { floor: 0, seat: 5 };

/** Seconds between two hats that go up out of the windows of one carriage. */
const SALUTE = 2.6;

const GOLDEN = 0.618033988749895;
/** The same view for this many seconds sends people to sleep, the last ones after twice as long. */
const SLEEPY = 25;
/** How many sections of bare boards they watch before that is dull too. The first minute has some, and should not begin with a yawn. */
const PATIENCE = 6;
/** Seconds for which nobody stirs once the belt has stopped. It is the first silence of the game. */
const HUSH = 2.4;
/** They look at the lever for at least this many seconds longer than it is held, and not all equally long. */
const LINGER = 0.5;
/** A lasting mood is not left before it has shown for this many seconds. */
const SETTLED = 1.2;

/** What a scene does with the passengers. */
export interface Occasion {
  /** Another game that begins now is the next stage of the same journey, so nobody jumps in their seat. */
  ridingOn?: boolean;
  /** They lean out of the windows on the audience's side, because the train is out in the open. */
  atWindows?: boolean;
}

export interface Passenger {
  readonly hat: Hat;
  /** 0 for the carriage that the player sits in. */
  readonly floor: number;
  readonly seat: number;
  /** A constant for this person, 0 to 1. */
  readonly phase: number;
  /** Who they share the window with: -1 to their left, 1 to their right. */
  readonly neighbour: -1 | 1;
  /** Whether they have a handkerchief out, once they lean out of the windows. The others look where the train goes. */
  readonly waves: boolean;
  mood: Mood;
  moodBefore: Mood;
  /** When the mood began, in seconds of the game. */
  since: number;
  /** What they are about to do, and what follows on it. */
  next: { mood: Mood; at: number; then?: Mood } | null;
}

/** Three carriages at most, one on top of the other. */
export function storeysOf(state: ReadonlyState): number {
  return Math.min(BENCHES.length, state.levels.carriage + 1);
}

export class Feelings {
  readonly people: Passenger[] = [];
  #strips: ReadonlyState['strips'] | null = null;
  /** Sections in a row that they had seen before, and since when. */
  #dull = 0;
  #dullSince = 0;
  #bare = 0;
  #hilly = true;
  /** The seats beside the lever that somebody has a hand on, and when it was let go. */
  #watching: { seats: readonly number[]; until: number } = { seats: [], until: 0 };
  #now = 0;
  #atWindows = false;

  /** Call once per frame. `now` is the moment on screen in ticks. */
  sync(state: ReadonlyState, events: readonly SimEvent[], now: number, { ridingOn = false, atWindows = false }: Occasion = {}): void {
    const passed = now / TICKS_PER_SECOND - this.#now;
    this.#now = now / TICKS_PER_SECOND;
    const loaded = state.strips !== this.#strips;
    if (loaded) {
      this.#strips = state.strips;
      this.people.length = ridingOn ? Math.min(this.people.length, storeysOf(state) * BENCHES[0]!.length) : 0;
      // The clock of the new game reads something else.
      for (const person of this.people) {
        person.since += passed;
        person.next = null;
      }
      const [last, before] = state.strips[0]!.passed;
      this.#dull = last && last === before ? 2 : 0;
      this.#dullSince = this.#now;
      this.#bare = 0;
    }
    this.#board(state, loaded);
    if (atWindows !== this.#atWindows) {
      this.#atWindows = atWindows;
      // The picture has been cut, so they are in the middle of it.
      for (const person of this.people) {
        person.mood = person.moodBefore = this.#lasting(person, state);
        person.since = -1e6;
        person.next = null;
      }
    }
    for (const event of events) this.#notice(event);
    for (const person of this.people) this.#update(person, state);
  }

  /** Lets a passenger with this hat do something now, such as the one who is speaking. */
  act(hat: string, mood: Mood): void {
    const person = this.people.find((p) => p.hat === hat) ?? this.people[4];
    if (person) this.#begin(person, mood);
  }

  /** Whoever sits on these seats of the first carriage looks at the lever, until this is called with null. */
  watch(seats: readonly number[] | null): void {
    if (seats) this.#watching = { seats, until: Infinity };
    else if (this.#watching.until === Infinity) this.#watching.until = this.#now + LINGER;
    if (!seats) return;
    for (const person of this.people) {
      // Not in the middle of clapping. That ends first.
      if (this.#watches(person) && person.mood !== 'watching' && !Number.isFinite(MOODS[person.mood])) this.#begin(person, 'watching');
    }
  }

  /** A carriage comes down on its springs, and all the hats in it hop at once. The lowest is 0. */
  jolt(floor: number): void {
    for (const person of this.people) if (person.floor === floor) this.#begin(person, 'hop');
  }

  #board(state: ReadonlyState, loaded: boolean): void {
    const storeys = storeysOf(state);
    for (let floor = this.people.length / BENCHES[0]!.length; floor < storeys; floor++) {
      BENCHES[floor]!.forEach((hat, seat) => {
        const phase = ((floor * 10 + seat + 1) * GOLDEN) % 1;
        const person: Passenger = { hat, floor, seat, phase, neighbour: seat % 2 ? -1 : 1, waves: wavesFrom(seat, phase), mood: 'looking', moodBefore: 'looking', since: -1e6, next: null };
        person.mood = person.moodBefore = this.#lasting(person, state);
        this.people.push(person);
        // A new storey arrives with its passengers at the windows.
        if (!loaded) this.#soon(person, 'wave', 0.4 + phase * 1.2);
      });
    }
  }

  #notice(event: SimEvent): void {
    switch (event.type) {
      case 'section-seen':
        if (event.strip === MAIN) this.#see(event);
        return;
      case 'thing-fell':
        // Over the Great Wheel, in front of the train. Nothing else that falls is seen from here.
        if (event.strip === MAIN && event.cause === 'unset' && (event.onto === 'pit' || event.onto === 'net')) {
          this.#some(event.place, 0.4, 'startled');
        }
        return;
      case 'locomotive-started':
        for (const person of this.people) this.#soon(person, 'startled', person.phase * 0.12);
        return;
      case 'spliced':
        this.#spread('applause', 0.2);
        return;
      case 'first-movement':
      case 'station-part-built':
        for (const person of this.people) this.#soon(person, 'applause', 0.2 + person.phase * 0.8);
        return;
      case 'arrival':
        this.#arrive(event.now);
        return;
      default:
    }
  }

  #arrive(now: Arrival): void {
    if (now === 'braking') {
      // The brakes wake whoever was asleep. The others only look up.
      for (const person of this.people) if (person.mood === 'asleep') this.#soon(person, 'startled', person.phase * 0.8);
    } else if (now === 'running') {
      this.#some(Math.round(this.#now), 0.5, 'puzzled');
    } else if (now === 'arrived') {
      this.#spread('wave', HUSH);
    } else if (now === 'cut') {
      for (const person of this.people) this.#begin(person, 'startled');
    }
  }

  /** The child begins, then it goes from neighbour to neighbour, and the hats come off last. */
  #spread(mood: Mood, delay: number): void {
    for (const person of this.people) {
      const away = Math.abs(person.seat - FIRST.seat) + 2 * Math.abs(person.floor - FIRST.floor);
      person.next = { mood, at: this.#now + delay + away * 0.28, ...(LIFTS.has(person.hat) && { then: 'hat-up' }) };
    }
  }

  #see({ sight, because, cover, paid, peg }: SectionSeen): void {
    // The first hill after flat boards is a sight, even with nothing on it.
    const ooh = sight === BARE && cover.hill > 0 && !this.#hilly;
    this.#hilly = cover.hill > 0;
    this.#bare = sight === BARE && !ooh ? this.#bare + 1 : 0;
    const dull = because === 'repeat' || because === 'seen-last-lap' || this.#bare > PATIENCE;
    if (!dull) this.#dull = 0;
    else if (this.#dull++ === 0) this.#dullSince = this.#now;

    const lot = Math.round(this.#now * 7) + peg;
    if (ooh) {
      this.#some(lot, 0.7, 'delight');
    } else if (because === 'first') {
      for (const person of this.people) {
        // About half of them. The rest go on looking, or the wave of hats would be a drill.
        if (chance(lot, person) < 0.55) this.#soon(person, LIFTS.has(person.hat) ? 'hat-up' : 'delight', 0.2 + person.phase * 1.1);
      }
    } else if (because === 'fresh') {
      if (paid > 0) this.#some(lot, 0.16, 'delight');
      // She knows them all by name.
      if (cover.sheep > 0) for (const person of this.people) if (person.hat === 'cornette') this.#soon(person, 'delight', 0.3);
    } else if (because === 'repeat') {
      this.#pairs(lot, 0.14);
    } else {
      this.#some(lot, 0.3, 'puzzled');
    }
  }

  /** A share of the passengers, never the same ones twice running. */
  #some(lot: number, share: number, mood: Mood): void {
    for (const person of this.people) if (chance(lot, person) < share) this.#soon(person, mood, person.phase * 1.2);
  }

  /** Two at one window turn to each other. */
  #pairs(lot: number, share: number): void {
    for (let i = 0; i + 1 < this.people.length; i += 2) {
      const [one, other] = [this.people[i]!, this.people[i + 1]!];
      if (chance(lot, one) >= share || one.mood === 'asleep' || other.mood === 'asleep') continue;
      this.#soon(one, 'chat', 0.3);
      this.#soon(other, 'chat', 0.5);
    }
  }

  #soon(person: Passenger, mood: Mood, delay: number): void {
    // Whatever is under way is finished first. Only a fright comes at once.
    const busy = mood === 'startled' ? 0 : Math.max(0, person.since + MOODS[person.mood] - this.#now);
    const wait = Number.isFinite(busy) ? busy : 0;
    if (wait > 1.5 || person.next) return;
    person.next = { mood, at: this.#now + Math.max(wait, delay) };
  }

  #update(person: Passenger, state: ReadonlyState): void {
    if (person.next && this.#now >= person.next.at) {
      const { mood, then } = person.next;
      this.#begin(person, mood);
      if (then) person.next = { mood: then, at: this.#now + MOODS[mood] };
      return;
    }
    if (this.#atWindows && person.mood === 'ahead' && this.#salutes(person)) this.#begin(person, 'hat-up');
    // What they are about to do begins from the mood that they are in.
    if (person.next) return;
    const shown = this.#now - person.since;
    const lasting = this.#lasting(person, state);
    const over = Number.isFinite(MOODS[person.mood]) ? shown >= MOODS[person.mood] : shown >= SETTLED + person.phase * 1.5;
    if (over && person.mood !== lasting) this.#begin(person, lasting);
  }

  #watches({ floor, seat, phase }: Passenger): boolean {
    const { seats, until } = this.#watching;
    return floor === 0 && seats.includes(seat) && this.#now < until + phase;
  }

  /** One hat at a time goes up in each carriage, and it goes round among those who have a hand free. Nobody does it twice running. */
  #salutes({ floor, seat }: Passenger): boolean {
    const free = this.people.filter((other) => other.floor === floor && !other.waves && LIFTS.has(other.hat));
    const at = this.#now / SALUTE + floor * GOLDEN;
    return at % 1 < 0.1 && free[Math.floor(at) % Math.max(2, free.length)]?.seat === seat;
  }

  #begin(person: Passenger, mood: Mood): void {
    person.moodBefore = person.mood;
    person.mood = mood;
    person.since = this.#now;
    person.next = null;
  }

  #lasting(person: Passenger, state: ReadonlyState): Mood {
    if (this.#atWindows) return person.waves ? 'farewell' : 'ahead';
    if (this.#watches(person)) return 'watching';
    const { phase, hat } = person;
    // Sitting up, with an eye on the crank: before the first journey, and again when the land is drawn into the station.
    if (!hasMoved(state) || state.arrival === 'letting-go') return 'waiting';
    // Nobody sleeps through the arrival. From Stop on, everyone looks out for the station.
    if (state.arrival !== 'running') return 'looking';
    if (this.#dull <= Math.floor(phase * 3)) return 'looking';
    // He has farmed. He is up before all of them, and never dozes.
    const asleep = hat !== 'cap' && this.#now - this.#dullSince > SLEEPY * (1 + phase);
    return asleep ? 'asleep' : 'bored';
  }
}

/** Whether the train has ever been under way. A new strip starts one full length in, see createStrip(). */
export function hasMoved({ strips }: ReadonlyState): boolean {
  const main = strips[0]!;
  return main.joined || main.phase > 0 || main.steps > cellCount(main);
}

/**
 * About every second one. Mostly whoever stands towards the tail, because from there the cloth flies back over the red
 * between two windows.
 */
function wavesFrom(seat: number, phase: number): boolean {
  return seat % 2 ? phase > 0.2 : phase > 0.9;
}

/** From 0 to 1, the same every time for the same occasion and person. */
function chance(lot: number, { floor, seat }: Passenger): number {
  const mixed = Math.imul(lot + 1, 0x9e3779b1) ^ Math.imul(floor * 10 + seat + 1, 0x85ebca6b);
  return ((mixed ^ (mixed >>> 15)) >>> 0) / 2 ** 32;
}
