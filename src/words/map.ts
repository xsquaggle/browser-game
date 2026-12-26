/** The map of the line on the title screen. Every finished country is laid on it and stays there. */
export const map = {
  title: 'Map of the line',
  /** Before the first journey. */
  empty: 'Nothing has been built yet. Tickets are on sale.',
  /** During the first journey, and after its arrival. */
  underway: 'This country goes here when the next journey begins.',
  here: 'The train is here',
  fares: 'Every country on the map adds {n}% to all fares.',
} as const;

/** What the map calls the country of each run, in order. After the last, the last again. The board on
 * the platform says Nearly every time, and none of these makes it wrong. */
export const stations = [
  'Nearly',
  'Also Nearly',
  'Nearly Again',
  'The Other Nearly',
  'Still Nearly',
  'Nearly Nearly',
  'Very Nearly',
  'Nearly There',
] as const;
