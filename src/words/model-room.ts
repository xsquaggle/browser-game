/**
 * Plaques in the model room for what has no entry in the manifest. Everything else has its name and
 * description there. A line has room for about 90 characters.
 */
export const plaques = {
  passengers: {
    name: 'Passengers',
    line: 'Twelve of them, all with tickets to Nearly. None has looked down yet.',
  },
  conductor: {
    name: 'The Conductor',
    line: 'An arm, with a cap for the fares. The rest of the conductor has never been needed.',
  },
  crane: {
    name: 'The Crane',
    line: 'Brings each machine under a dust sheet, as if nobody could guess.',
  },
  governor: {
    name: 'The Governor',
    line: 'Two brass balls that swing out with speed. Nothing else here is allowed to get excited.',
  },
  organ: {
    name: 'The Steam Organ',
    line: 'Five boilers. When steam runs short, their lids dance in time. It is not a good sign.',
  },
  drive: {
    name: 'The Drive',
    line: 'From the locomotive to the Great Wheel. The train moves everything here but itself.',
  },
  pit: {
    name: 'The Pit',
    line: 'Where the land went before the splice. It is folded, because the Company is not careless.',
  },
  sky: {
    name: 'The Sky',
    line: 'Painted cloth, with the sun on a wire. Fine weather was cheaper by the yard.',
  },
  shed: {
    name: 'The Shed',
    line: 'Few people see it from here. The passengers believe that they left it long ago.',
  },
  torn: {
    name: 'Torn holes',
    line: 'Where something fell off. Passengers are asked to admire the land on either side.',
  },
} as const;

/** One line for each passenger, by model, in place of the line above while that one is on the table. */
export const passengerPlaques = {
  passenger: 'The top hat. Has seen better, and owned some of it.',
  'passenger-2': 'The sailor cap. Says what is there, and asks what nobody else does.',
  'passenger-3': 'The wide brim. Would like the country done properly.',
  'passenger-4': 'The cornette. On first-name terms with the sheep.',
  'passenger-5': 'The bowler. Counts everything, and is asleep before anybody else.',
  'passenger-6': 'The headscarf. Brought lunch for a long journey, and was right.',
  'passenger-7': 'The feather. Would sooner walk, and might have been there by now.',
  'passenger-8': 'The turban. Has a guidebook, which the country has not read.',
  'passenger-9': 'The boater. On holiday, and pleased with all of it.',
  'passenger-10': 'The pillbox. Half listening, and quick to say so.',
  'passenger-11': 'The flat cap. Knows what land wants, and has waited to be asked.',
  'passenger-12': 'The bobble hat. Saw it first.',
} as const;

/** Headings of the list. */
export const shelves = {
  works: 'The works',
  land: 'The land',
  onBoard: 'On board',
  inTheShed: 'In the shed',
  /** The drive, the governor and the organ. One of them has the name "The Drive". */
  drive: 'Steam and shafts',
} as const;
