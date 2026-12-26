import type { Mood, Voice } from './passengers/cast.ts';

/**
 * The few words of the ending. Passengers.hushed is set from the moment the regulator is put to
 * Stop, and nobody says anything that is not in here.
 *
 * The belt stopping is the first silence of the game, and it belongs to the player. Four seconds
 * at least pass before "Listen.", and nothing answers it. From the cut to the first turn of the
 * train's own wheels there are no words, labels or buttons at all.
 */
export interface EndingLine {
  /** The moment, for whoever stages it. */
  readonly when: string;
  readonly voice: Voice;
  readonly mood: Mood;
  readonly words: string;
}

export const endingLines = [
  {
    when: 'The player has put the regulator to Stop, and the camera is with the station: `state.arrival` is `stopping`.',
    voice: 'turban',
    mood: 'looking',
    words: 'Next stop, Nearly.',
  },
  {
    when: 'The belt has begun to wind down: `state.arrival` is `braking`.',
    voice: 'bowler',
    mood: 'looking',
    words: 'This will be Nearly.',
  },
  {
    when: 'At least four seconds after the last clack. Then nothing until the shears.',
    voice: 'sailor',
    mood: 'looking',
    words: 'Listen.',
  },
  {
    when: 'The train moves by itself for the first time. The same view and the same child as in the first minute.',
    voice: 'sailor',
    mood: 'delight',
    words: "We're off.",
  },
  {
    when: 'The first sheep, or failing that the first tree, passes close by the window.',
    voice: 'cornette',
    mood: 'delight',
    words: 'Goodbye, Bernard.',
  },
  {
    when: 'The next shed: bare boards outside, and the train at a stand.',
    voice: 'sailor',
    mood: 'chat',
    words: 'Are we there?',
  },
  {
    when: 'Two seconds later. The last words of the game.',
    voice: 'topper',
    mood: 'looking',
    words: 'Nearly.',
  },
] as const satisfies readonly EndingLine[];

/**
 * Lettering in the shed that the ending pays off. Models cannot import it, so they repeat it: SHEARS_SIGN in
 * src/models/parts/shears-measures.ts and STATION_NAME in station.ts beside it. Change both places.
 */
export const signs = {
  /** On the glass over the shears, in plain sight from the first pull-back on. */
  shearsCase: 'In case of arrival',
  /** The name board, the second part of six. The station says so long before it is one. */
  station: 'Nearly',
  /** On the regulator, for the notch that appears at the end. */
  stopNotch: 'Stop',
} as const;

/** The card after the last line. */
export const arrivalCard = {
  title: 'Arrived',
  /** Filled from the game: how far the land has gone past, and how long the finished strip is. */
  byCountry: 'Distance covered by the country: {n} miles',
  byTrain: 'Distance covered by the train: {n} yards',
  thanks: 'The Company thanks you for standing still with us.',
  keepsake: 'Take one thing along',
  goOn: 'On to the next shed',
} as const;
