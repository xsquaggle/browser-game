import type { EntryId } from './entries.ts';

/**
 * Exceptions to the rule that an entry uses the file named after it. `planter.model.ts` is the
 * model of the entry `planter`, and nobody has to write that down.
 *
 * Write a line here only if an entry deliberately goes without, with the reason, or if it shares
 * a file with another entry. A `*` at the end covers every entry that begins that way:
 *
 *   regulator: { notNeeded: 'It stands inside the carriage and belongs to its model.' },
 *   crank: 'regulator',
 *   'scene-*': { notNeeded: 'A scene is what the land shows.' },
 */
export type Exceptions = Readonly<Partial<Record<EntryId | `${string}-*`, string | { notNeeded: string }>>>;

/** Modeling owns these. */
export const models: Exceptions = {
  // One thing on the ledge: the crank folds up into the lever.
  crank: 'regulator',
  'scene-*': { notNeeded: 'A scene is what the land shows. Its hills, trees, houses and sheep have models of their own, and the album has its postcard.' },
  'great-wheel': 'wheel-great',
  nets: 'net',
  undercroft: 'undercroft-wall',
  splice: 'splicer',
  // The train goes out through them.
  arrival: 'shed-doors',
};

/** Technical art owns these. */
export const animations: Exceptions = {
  crank: 'regulator',
  carriage: { notNeeded: 'The train never moves. Its wheels, and what swings inside, are models of their own.' },
  'great-wheel': 'wheel-great',
  nets: 'net',
  undercroft: 'undercroft-wall',
  splice: 'splicer',
  arrival: 'shed-doors',
  // The land rides on the belt. Whatever comes up or falls off moves the same way, so the renderer does that for all.
  'blank-ground': { notNeeded: 'It comes off the roll and rides along.' },
  hill: { notNeeded: 'It stands up under the Crimper, and what moves there is the Crimper.' },
  grass: { notNeeded: 'It is printed cell by cell under the Flocker.' },
  sheep: { notNeeded: 'It trots into place, wobbles and falls by the shader for all things on the land.' },
  tree: { notNeeded: 'It pops up, wobbles and falls by the shader for all things on the land.' },
  house: { notNeeded: 'It rises under the die, wobbles and falls by the shader for all things on the land.' },
  snow: { notNeeded: 'Its flakes are an effect, and it is gone as soon as the land hangs.' },
  'mountain-strip': { notNeeded: 'It rides on wheel-mountain, which has one.' },
  'scene-*': { notNeeded: 'A scene is what the land shows.' },
  station: { notNeeded: 'Rendering lets each of its six parts rise out of the land, as it does with houses.' },
};

/** Interface owns these. */
export const icons: Exceptions = {};

/** Audio owns these. */
export const sounds: Exceptions = {
  'blank-ground': { notNeeded: 'Bare land makes no sound of its own. The belt under it does.' },
  hill: { notNeeded: 'Heard as the blow of the Crimper.' },
  grass: { notNeeded: 'Heard as the puff of the Flocker.' },
  sheep: { notNeeded: 'Heard with the Shepherd, and as the cue bleat when one falls.' },
  tree: { notNeeded: 'Heard as the stake of the Planter, and as the cue fall.' },
  house: { notNeeded: 'Heard as the stamp of the Village Press, and as the cue fall.' },
  snow: { notNeeded: 'Heard as the bellows of the Weather Loft.' },
  fares: { notNeeded: 'Heard as the cue fare, with more coins for a better scene.' },
  steam: { notNeeded: 'An amount and not an event. What it drives is heard.' },
  crank: { notNeeded: 'Heard as the cue crank, once for each click of the ratchet.' },
  regulator: { notNeeded: 'Heard as the cue lever.' },
  locomotive: { notNeeded: 'Heard as the cue engine when it starts.' },
  'clack-wheel': { notNeeded: 'Played by the clock of the belt itself, from the recording clack.' },
  roll: { notNeeded: 'Heard as the cues warning and alarm.' },
  'great-wheel': { notNeeded: 'Part of the rumble of the belt.' },
  splicer: { notNeeded: 'Heard as the cue splice.' },
  nets: { notNeeded: 'Heard as the cue nets.' },
  shears: { notNeeded: 'Heard as the cues shears and cut.' },
  carriage: { notNeeded: 'Heard as the cue buy. The murmur of the passengers is the recording carriage.' },
  boiler: { notNeeded: 'Heard as the cue buy.' },
  gearing: { notNeeded: 'Heard as the cue buy.' },
  oil: { notNeeded: 'Heard as the cue buy.' },
  paste: { notNeeded: 'Heard as the cue buy.' },
  undercroft: { notNeeded: 'Heard as the cue undercroft. The tune then plays upside down as well.' },
  'peg-drums': { notNeeded: 'Heard as the cue unlock. Pegs are the cues peg-in and peg-out.' },
  'mountain-strip': { notNeeded: 'Heard as the cue unlock. Strings then join the band.' },
  splice: { notNeeded: 'Heard as the cue splice, and a lap of music a whole tone higher.' },
  station: { notNeeded: 'Heard as the cue unlock for each part.' },
  arrival: { notNeeded: 'Heard as the cues glass, shears, cut, doors, settle, train, whistle and arrival.' },
  'next-run': { notNeeded: 'The tune starts again from its first note.' },
  'scene-*': { notNeeded: 'The first time, passengers are heard as the cue delight.' },
  'keepsake-boiler': { notNeeded: 'Uses the sounds of the first line.' },
  'keepsake-*': { notNeeded: 'Heard as the cue stamp when it is chosen.' },
};
