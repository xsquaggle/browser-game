import type { EntryId } from './entries.ts';
import type { ManifestEntry } from './schema.ts';

/** What the player reads about each entry of the manifest. World and writing owns this file. See docs/voice.md. */
export const names: Partial<Record<EntryId, Pick<ManifestEntry, 'name' | 'description'>>> = {
  // What the strip carries.
  'blank-ground': {
    name: 'Blank ground',
    description: 'Land as it comes off the roll. Passengers will look at it, though not for long.',
  },
  hill: {
    name: 'Hill',
    description: 'Ground that has been through the Crimper. It goes up, then comes down.',
  },
  grass: {
    name: 'Grass',
    description: 'Whatever stands, stands on this. It is also a view, if there is nothing better.',
  },
  sheep: {
    name: 'Sheep',
    description: 'Quick to hold, so they can go on late. Cannot be seen in snow.',
  },
  tree: {
    name: 'Trees',
    description: 'They sway before they hold. They want a good run the right way up before the land turns over.',
  },
  house: {
    name: 'Houses',
    description: 'They take the longest to hold. Turned over too soon, they leave.',
  },
  snow: {
    name: 'Snow',
    description: 'Makes any view worth more, sheep excepted. Slides off when the land turns over.',
  },
  // What the works run on.
  fares: {
    name: 'Fares',
    description: 'What passengers pay for the view. They pay half for one they have just seen.',
  },
  steam: {
    name: 'Steam',
    description: 'One measure for each machine. The boiler decides how many that is.',
  },
  // Machines the player places.
  crimper: {
    name: 'Crimper',
    description: 'Presses hills into the land. Lifts politely over anything that stands.',
  },
  flocker: {
    name: 'Flocker',
    description: 'Rings up grass, either way up. Nothing else takes hold without it.',
  },
  shepherd: {
    name: 'Shepherd',
    description: 'Lowers sheep onto grass. They hold sooner than trees, so it may stand closer to the window.',
  },
  planter: {
    name: 'Planter',
    description: 'Puts trees into grass. They sway until they hold, so give them a long run.',
  },
  'village-press': {
    name: 'Village Press',
    description: 'Stamps houses, and flattens most trees underneath. Plant afterwards.',
  },
  'weather-loft': {
    name: 'Weather Loft',
    description: 'Sieves snow over everything. Some of the sheep may be hard to find.',
  },
  shaker: {
    name: 'Shaker',
    description: 'Beats hanging land until nothing is left on it. What falls may be caught and used again.',
  },
  // Fixed equipment.
  crank: {
    name: 'Crank',
    description: 'Moves the countryside by hand. A temporary arrangement.',
  },
  regulator: {
    name: 'Regulator',
    description: 'Sets how fast the country goes by. Machines must keep up as best they can.',
  },
  locomotive: {
    name: 'Locomotive',
    description: 'Turns the land. It also has wheels, which have not been needed.',
  },
  'clack-wheel': {
    name: 'Clack wheel',
    description: 'Makes the sound of a journey. Passengers find it reassuring.',
  },
  roll: {
    name: 'Roll',
    description: 'All the ground there is.',
  },
  'great-wheel': {
    name: 'Great Wheel',
    description: 'Takes the country away once it has been looked at.',
  },
  splicer: {
    name: 'Splicer',
    description: 'Joins the end of the land to its beginning. To be used once.',
  },
  nets: {
    name: 'Nets',
    description: 'Catch what falls and hand it back to a machine of its kind, if there is one.',
  },
  shears: {
    name: 'Shears',
    description: 'In case of arrival.',
  },
  // Upgrades.
  carriage: {
    name: 'Carriage',
    description: 'More seats, on top of the last ones. The view costs no more, however many look at it.',
  },
  boiler: {
    name: 'Boiler',
    description: 'More steam, for more machines.',
  },
  gearing: {
    name: 'Gearing',
    description: 'Lets the regulator go further. The faster the land, the less time trees and houses have to hold.',
  },
  shafts: {
    name: 'Line shafts',
    description: 'Each row of machines has a shaft. This lets one more row work twice as fast, on the same steam.',
  },
  // Fittings. A machine carries one at a time.
  feeler: {
    name: 'Feeler',
    description: 'A finger that goes ahead. The machine strikes only where it finds what it was told to look for.',
  },
  mallet: {
    name: 'Mallet',
    description: 'Whatever was put down holds in half the time, even where the land turns over. Sheep included.',
  },
  felt: {
    name: 'Felt',
    description: 'Soft pads for the beaters. They knock off what stands, and leave hills and grass as they were.',
  },
  plough: {
    name: 'Plough',
    description: 'Where a peg is, it shoves off whatever stands and presses a new hill. It has never asked first.',
  },
  // Unlocks.
  undercroft: {
    name: 'Undercroft',
    description: 'Two more storeys under the stage. On one of them the land hangs.',
  },
  'peg-drums': {
    name: 'Peg drums',
    description: 'Eight pegs on every machine. Take one out, and it rests for that stretch of land.',
  },
  'night-carriage': {
    name: 'Night carriage',
    description: 'Ten sleepers see the land on its way home. They pay double, unless it looks as it did by day.',
  },
  'mountain-strip': {
    name: 'Mountains',
    description: 'Second-hand, worn brown hills included. They raise the fare for whatever stands in front.',
  },
  splice: {
    name: 'The Splice',
    description: 'The land has no more end. From now on, everything comes back.',
  },
  station: {
    name: 'Nearly Station',
    description: 'A station, in six parts. Once all six stand, the train can arrive. It has never tried.',
  },
  arrival: {
    name: 'Arrival',
    description: 'The train stops at the station. There is no procedure for this.',
  },
  'next-run': {
    name: 'The Next Shed',
    description: 'The same line, from another shed. The finished country stays on the map and raises every fare.',
  },
  // Keepsakes. Each can be taken once, and they add up from run to run.
  'keepsake-pegs': {
    name: 'Pocket of pegs',
    description: 'Eight for every machine, from the first minute.',
  },
  'keepsake-roll': {
    name: 'Longer roll',
    description: 'A quarter more ground, before there is no more ground.',
  },
  'keepsake-shepherd': {
    name: 'Old Shepherd',
    description: 'Second-hand. Already in its place, and waiting for grass.',
  },
  'keepsake-passengers': {
    name: 'Regulars',
    description: 'They bring a second carriage and all their opinions.',
  },
  'keepsake-shaft': {
    name: 'Borrowed shaft',
    description: 'One row of machines may go fast from the start. The old shed has not missed it yet.',
  },
  'keepsake-boiler': {
    name: 'Spare boiler',
    description: 'More steam than anybody needs yet.',
  },
  // Scenes. Each has a postcard, stamped the first time passengers see it.
  'scene-meadow': {
    name: 'Meadow',
    description: 'Grass, and nothing to interrupt it.',
  },
  'scene-downs': {
    name: 'Downs',
    description: 'Grassy hills. They are called downs because they go up.',
  },
  'scene-pasture': {
    name: 'Pasture',
    description: 'Grass, with sheep at it.',
  },
  'scene-fell': {
    name: 'Fell',
    description: 'Sheep on a hill. The name is not a warning.',
  },
  'scene-wood': {
    name: 'Wood',
    description: 'Trees on the flat, standing about.',
  },
  'scene-hanger': {
    name: 'Hanger',
    description: 'A wood on a slope. It was called that long before it was turned over.',
  },
  'scene-parkland': {
    name: 'Parkland',
    description: 'Trees and sheep. Somebody must own it.',
  },
  'scene-cottages': {
    name: 'Cottages',
    description: 'Houses on the flat. Nobody is ever in.',
  },
  'scene-hill-village': {
    name: 'Hill village',
    description: 'Houses on a hill, for the view of the train.',
  },
  'scene-farm': {
    name: 'Farm',
    description: 'Houses and sheep, on speaking terms.',
  },
  'scene-village': {
    name: 'Village',
    description: 'Houses, then trees. The Company first tried it the other way round.',
  },
};
