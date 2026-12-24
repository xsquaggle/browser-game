/** The map of the line on the title screen. Every finished country is laid on it and stays there. */
export const map = {
  title: 'Map of the line',
  empty: 'Nothing has been built yet. Tickets are on sale.',
  here: 'The train is here',
  fares: 'Every country on the map adds {n}% to all fares.',
} as const;

/** The lines, by the shed that a run is played in. */
export const lines = {
  inland: 'The Inland Line',
  coast: 'The Coast Line',
} as const;

/** The station that each run ends at, in order. After the last, the last again. */
export const stations = [
  'Nearly',
  'Nearly-on-Sea',
  'Very Nearly',
  'Almost-on-Sea',
  'Not Far Now',
  'Next-to-the-Sea',
  'Any Minute',
  'There',
] as const;
