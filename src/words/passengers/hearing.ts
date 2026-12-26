import { CELLS_PER_SECTION, MAIN, MAX_SECTIONS, cellCount, isStationOffered, mainStrip, nextUnlock, speedLimits } from '../../sim/index.ts';
import type { ReadonlyState, SectionSeen, SimEvent } from '../../sim/index.ts';
import { MEMORY } from './outlook.ts';
import type { Notice, Outlook, Passing, Thing } from './outlook.ts';

/** Which machine makes which thing. */
const MADE_BY: Readonly<Record<string, Thing>> = {
  crimper: 'hill',
  flocker: 'grass',
  planter: 'trees',
  shepherd: 'sheep',
  'village-press': 'houses',
};
/** A machine that let land go by counts as too slow for this many seconds. */
const OUTPACED_SECONDS = 15;
/** A Shaker that has not struck for this many seconds has stopped. */
const BANGING_SECONDS = 3;
/** The regulator has come to rest after this many seconds, and moved if by this many mph. */
const SETTLED_SECONDS = 1;
const NOTICEABLE_MPH = 4;
/** Nobody has been away unless it was at least this long. */
const AWAY_SECONDS = 60;

/**
 * Turns what the simulation reports into what passengers notice. It leaves out everything that
 * happens below the stage or behind the backcloth, unless the night carriage hangs beside it.
 */
export class Hearing {
  /** Newest first, and at least a lap of it once the land goes round. */
  readonly #passed: Passing[] = [];
  /** How many have passed since the splice. Before it, there were no laps. */
  #passedInLoop = 0;
  readonly #outpaced = new Map<Thing, number>();
  readonly #nights: Passing[] = [];
  #struckAt = -Infinity;
  #behind: Passing | null = null;
  #seconds = 0;
  #speed: { mph: number; since: number } | null = null;
  #remarkedMph: number | null = null;

  /** Call once per frame. `seconds` is real time since the last call. */
  hear(state: ReadonlyState, events: readonly SimEvent[], seconds: number, tell: (o: Outlook, n: Notice) => void): void {
    const before = Math.floor(this.#seconds);
    this.#seconds += seconds;

    for (const event of events) {
      const notice = this.#notice(event);
      if (notice) tell(this.#outlook(state), notice);
    }

    const mph = milesAnHour(state);
    if (this.#speed?.mph !== mph) this.#speed = { mph, since: this.#seconds };
    if (state.locomotive && this.#seconds - this.#speed.since >= SETTLED_SECONDS) {
      const by = mph - (this.#remarkedMph ?? mph);
      this.#remarkedMph ??= mph;
      if (Math.abs(by) >= NOTICEABLE_MPH) {
        this.#remarkedMph = mph;
        tell(this.#outlook(state), { type: 'speed-changed', by });
      }
    }
    if (Math.floor(this.#seconds) > before) tell(this.#outlook(state), { type: 'second-passed' });
  }

  #notice(event: SimEvent): Notice | null {
    switch (event.type) {
      case 'section-seen':
        if (event.strip !== MAIN) {
          this.#behind = passing(event);
          return { type: 'mountain-passed' };
        }
        this.#passed.unshift(passing(event));
        this.#passed.length = Math.min(this.#passed.length, MAX_SECTIONS + 1);
        this.#passedInLoop++;
        return { type: event.sight === 'station' ? 'station-passed' : 'land-passed' };
      case 'night-seen':
        this.#nights.unshift(passing(event));
        this.#nights.length = Math.min(this.#nights.length, MEMORY);
        return { type: event.sight === 'station' ? 'night-station-passed' : 'night-passed' };
      case 'night-hung':
        return { type: 'night-moved' };
      case 'machine-beat': {
        if (event.kind === 'shaker' && event.outcome === 'struck' && event.strip === MAIN) this.#struckAt = this.#seconds;
        const thing = MADE_BY[event.kind];
        if (thing && event.outcome === 'busy' && event.strip === MAIN) this.#outpaced.set(thing, this.#seconds);
        return null;
      }
      case 'thing-fell':
        // Unset things fall wherever the land turns over. Only the Great Wheel is in view of the train.
        if (event.strip !== MAIN || event.cause !== 'unset') return null;
        return event.onto === 'pit' || event.onto === 'net' ? { type: 'fell', thing: event.thing } : null;
      case 'first-movement':
        return { type: 'moved-off' };
      case 'locomotive-started':
        return { type: 'engine-started' };
      case 'unlocked':
        if (event.id === 'night-carriage') return { type: 'night-began' };
        return event.id === 'mountain-strip' ? { type: 'mountains-arrived' } : null;
      case 'upgraded':
        return event.id === 'carriage' ? { type: 'carriage-added' } : null;
      case 'spliced':
        this.#passedInLoop = 0;
        return { type: 'spliced' };
      case 'time-away-paid':
        return event.seconds >= AWAY_SECONDS ? { type: 'came-back' } : null;
      default:
        return null;
    }
  }

  #outlook(state: ReadonlyState): Outlook {
    const outpaced = [...this.#outpaced].filter(([, at]) => this.#seconds - at < OUTPACED_SECONDS);
    const land = mainStrip(state);
    const lap = cellCount(land) / CELLS_PER_SECTION;
    return {
      passed: this.#passed.slice(0, MEMORY),
      lapAgo: land.joined && this.#passedInLoop > lap ? (this.#passed[lap] ?? null) : null,
      nights: this.#nights,
      banging: this.#seconds - this.#struckAt < BANGING_SECONDS && !isPadded(state),
      behind: this.#behind,
      outpaced: new Set(outpaced.map(([thing]) => thing)),
      mph: milesAnHour(state),
      topMph: speedLimits(state).fastest,
      secondsAtThisSpeed: this.#seconds - (this.#speed?.since ?? this.#seconds),
      secondsHere: this.#seconds,
      canVary: state.unlocked.includes('peg-drums') || nextUnlock(state)?.id === 'peg-drums',
      ploughed: state.machines.some(({ strip, fitting }) => strip === MAIN && fitting === 'plough'),
      looped: land.joined,
      wantsToArrive: isStationOffered(state),
      stationParts: state.stationParts,
    };
  }
}

/** With felt on its beaters a Shaker lets people sleep. */
const isPadded = ({ machines }: ReadonlyState): boolean =>
  machines.every(({ kind, strip, fitting }) => kind !== 'shaker' || strip !== MAIN || fitting === 'felt');

function passing({ sight, cover, because, loose }: Pick<SectionSeen, 'sight' | 'cover' | 'because' | 'loose'>): Passing {
  const [scene = '', snow] = sight.split('+');
  return { scene: scene.replace(/^scene-/, '') as Passing['scene'], snowy: snow === 'snow', cover, because, loose };
}

/** What the regulator shows. While the crank turns the belt, it moves or it does not. */
function milesAnHour(state: ReadonlyState): number {
  return state.locomotive || state.cranked > 0 ? state.regulator : 0;
}
