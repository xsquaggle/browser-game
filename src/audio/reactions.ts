/**
 * Decides which cue answers which event: the fares, what passengers make of the view,
 * things that fall, the bell of the roll, and everything new. Machines are not in here,
 * because they play on the beat, see soundscape.ts. Knows no browser, so it can be tested.
 */
import { tuning } from '../content/tuning.ts';
import { MAIN, STATION, mainStrip, rollShare } from '../sim/index.ts';
import type { ReadonlyState, SectionSeen, SimEvent, ThingFell } from '../sim/index.ts';

export interface CueChange {
  /** Seconds to wait. */
  after?: number;
  /** The cell of the main strip with which it is due, in place of now. */
  cell?: number;
  /** Times as loud, and times as fast and high. */
  gain?: number;
  rate?: number;
  /** -1 left to 1 right. */
  pan?: number;
  /** Raises its notes by so many steps of the scale. */
  steps?: number;
}

export interface Ears {
  playCue(name: string, change?: CueChange): void;
  panOf(strip: string, place: number): number;
}

/** Passengers do not sigh at every section. Seconds between two sounds of the same kind, and of any kind. */
const SAME_AGAIN = 20;
const ANY_AGAIN = 4;
/** Nobody sighs right after a sight that is new to them. Seconds of wonder. */
const WONDER = 25;
/** Seconds between two rounds of the bell once it does not stop. */
const RING = 4;
/** Seconds between two bleats from falling sheep. */
const BLEAT = 12;
/** In a late factory something falls all the time. Seconds between two thumps, and until a fall is news again. */
const THUMP = 0.7;
const NEWS = 15;
/** Cells for which a shaft stands between two gears, as long as its movement shows. */
const BETWEEN_GEARS = 2;
/** Seconds from buying a boiler to its pipe landing on the organ, and how high each pipe speaks: up the home chord. */
const PIPE_LANDS = 0.9;
const PIPES = [0, 2, 4, 7, 9];

/** How it sounds where a thing lands. */
const LANDING: Readonly<Record<ThingFell['onto'], { gain: number; rate: number }>> = {
  land: { gain: 0.8, rate: 1 },
  boards: { gain: 1, rate: 1.1 },
  net: { gain: 0.45, rate: 0.9 },
  // A long way down.
  pit: { gain: 0.9, rate: 0.78 },
};

const SPLICE = 'splice';

export class Reactions {
  readonly #ears: Ears;
  /** The usual fare lately. More coins drop for a better one. */
  #usual = 0;
  readonly #voices = new Map<string, number>();
  #anyVoice = -Infinity;
  #wonder = -Infinity;
  /** The station has grown, and nobody has seen it yet. */
  #grown = false;
  #ring = -Infinity;
  #bleat = -Infinity;
  /** What has fallen since the last thump. */
  #fallen: ThingFell[] = [];
  #thump = -Infinity;

  constructor(ears: Ears) {
    this.#ears = ears;
  }

  /** Called once per frame, at audio time `now`. */
  hear(events: readonly SimEvent[], state: ReadonlyState, now: number): void {
    /** Swapping two machines, or paying for two things at once, is one sound. */
    const once = new Set<string>();
    const falls: ThingFell[] = [];
    let shifted: { fast: boolean } | undefined;
    for (const event of events) {
      if (event.type === 'thing-fell') falls.push(event);
      else if (event.type === 'section-seen') this.#seen(event, state, now);
      else {
        if (event.type === 'station-part-built') this.#grown = true;
        // Fares start small again, and should not sound poor for it.
        if (event.type === 'run-began') this.#usual = 0;
        if (event.type === 'shaft-changed') shifted = event;
        if (event.type === 'upgraded' && event.id === 'boiler') this.#ears.playCue('pipe', { after: PIPE_LANDS, steps: PIPES[event.level - 1] ?? 0 });
        const name = plainCue(event);
        if (name) once.add(name);
      }
    }
    for (const name of once) this.#ears.playCue(name);
    if (shifted) {
      const { steps } = mainStrip(state);
      this.#ears.playCue('gear-out', { cell: steps });
      this.#ears.playCue('gear-in', { cell: steps + BETWEEN_GEARS, rate: shifted.fast ? 1.12 : 0.92 });
    }
    this.#fall(falls, now);
    this.#bell(state, now, once.has('warning'));
  }

  #seen({ strip, sight, because, paid }: SectionSeen, state: ReadonlyState, now: number): void {
    const newStation = sight === STATION && this.#grown;
    if (newStation) this.#grown = false;
    if (newStation || (because === 'first' && sight !== 'bare' && sight !== 'muddle')) {
      this.#wonder = now;
      this.#voice('delight', now, 0);
    }
    // The mountains pay nothing themselves, and nobody minds seeing the same peak for a while.
    if (strip !== MAIN) return;

    // Nobody is bored on the way into the station.
    if (state.arrival !== 'running' && state.arrival !== 'stopping') this.#wonder = now;
    if (because === 'repeat') this.#voice('yawn', now, SAME_AGAIN);
    else if (because === 'seen-last-lap') this.#voice('bored', now, SAME_AGAIN);

    if (paid <= 0) return;
    const better = this.#usual === 0 ? 1 : paid / this.#usual;
    this.#usual += (paid - this.#usual) * (this.#usual === 0 ? 1 : 0.2);
    const coins = better > 2 ? 3 : better > 1.25 ? 2 : 1;
    const cell = 1 / Math.max(4, mainStrip(state).speed);
    for (let i = 0; i < coins; i++) {
      this.#ears.playCue('fare', { after: i * cell, gain: better < 0.6 ? 0.6 : 1, rate: 1 + 0.06 * i });
    }
  }

  #voice(name: string, now: number, again: number): void {
    if (now - (this.#voices.get(name) ?? -Infinity) < again) return;
    if (again > 0 && (now - this.#anyVoice < ANY_AGAIN || now - this.#wonder < WONDER)) return;
    this.#voices.set(name, now);
    this.#anyVoice = now;
    this.#ears.playCue(name);
  }

  /**
   * What comes down together is one heap, the bigger the louder. The first fall after a
   * quiet while is news and the band steps back for it. After that it is part of the works.
   */
  #fall(falls: readonly ThingFell[], now: number): void {
    this.#fallen.push(...falls);
    if (this.#fallen.length === 0 || now - this.#thump < THUMP) return;
    const news = now - this.#thump > NEWS && this.#fallen.some(({ cause }) => cause === 'unset');
    const heaps = Object.entries(LANDING)
      .map(([onto, sound]) => ({ ...sound, heap: this.#fallen.filter((fall) => fall.onto === onto) }))
      .filter(({ heap }) => heap.length > 0)
      .sort((a, b) => b.heap.length - a.heap.length);
    // When it is no longer news, the biggest heap is enough.
    for (const { heap, gain, rate } of news ? heaps : heaps.slice(0, 1)) {
      const pan = heap.reduce((sum, { strip, place }) => sum + this.#ears.panOf(strip, place), 0) / heap.length;
      this.#ears.playCue(news ? 'fall' : 'drop', { pan, rate, gain: gain * Math.min(1, 0.55 + 0.15 * heap.length) });
    }
    if (now - this.#bleat >= BLEAT && this.#fallen.some(({ thing }) => thing === 'sheep')) {
      this.#bleat = now;
      this.#ears.playCue('bleat', { after: 0.15 });
    }
    this.#fallen = [];
    this.#thump = now;
  }

  /** Read from the state and not from the event, so that it goes on ringing after a save was loaded. */
  #bell(state: ReadonlyState, now: number, justRang: boolean): void {
    const main = mainStrip(state);
    const nearlyOver = !main.joined && rollShare(state) <= tuning.belt.rollWarningShares[1];
    if (justRang) this.#ring = now;
    if (!nearlyOver || main.moved === 0 || now - this.#ring < RING) return;
    this.#ring = now;
    this.#ears.playCue('alarm');
  }
}

/** The events that always have the same answer. */
function plainCue(event: SimEvent): string | undefined {
  switch (event.type) {
    case 'machine-placed':
    case 'machine-moved':
      return 'place';
    case 'machine-removed':
      return 'remove';
    case 'fitted':
      return event.id === null ? 'unfit' : 'fit';
    case 'feeler-set':
      return 'plate';
    case 'first-movement':
      return 'jolt';
    case 'locomotive-started':
      return 'engine';
    case 'unlocked':
      // The splice has its own event.
      return event.id === SPLICE ? undefined : event.id === 'undercroft' ? 'undercroft' : 'unlock';
    case 'upgraded':
      return 'buy';
    case 'station-part-built':
      return 'unlock';
    case 'roll-low':
      return 'warning';
    case 'spliced':
      return 'splice';
    case 'arrival':
      return event.now === 'cut' ? 'cut' : undefined;
    case 'time-away-paid':
      return 'fare';
    default:
      return undefined;
  }
}
