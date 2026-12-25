import type { ManifestEntry } from './schema.ts';

/**
 * Every resource, machine, upgrade and unlock in the game, with its design numbers. Game design
 * owns this file. Plain data only. `manifest.ts` adds what the other disciplines make.
 *
 * To add an entry, add it here. The rest then shows up as empty in `npm run manifest`.
 */
export const entries = [
  // What the strip carries.
  {
    id: 'blank-ground',
    kind: 'resource',
    design: { fare: 0.2 },
    introducedBy: 'It is already under the window when the game starts, and the first turn of the crank moves it.',
  },
  {
    id: 'hill',
    kind: 'resource',
    design: { layer: 'ground' },
    introducedBy: 'The Crimper presses the first one within half a minute.',
  },
  {
    id: 'grass',
    kind: 'resource',
    design: { layer: 'ground' },
    introducedBy: 'It leaps up under the Flocker before the first minute is over.',
  },
  {
    id: 'sheep',
    kind: 'resource',
    design: { layer: 'standing', setSeconds: 5, hiddenBySnow: true },
    introducedBy: 'The Shepherd lowers the first flock at about minute 1.',
  },
  {
    id: 'tree',
    kind: 'resource',
    design: { layer: 'standing', setSeconds: 10 },
    introducedBy: 'The Planter stabs the first one in at about minute 4.',
  },
  {
    id: 'house',
    kind: 'resource',
    design: { layer: 'standing', setSeconds: 20 },
    introducedBy: 'The Village Press stamps the first ones at about minute 10.',
  },
  {
    id: 'snow',
    kind: 'resource',
    design: { layer: 'cover', fareMultiplier: 1.2, survivesTurningOver: false },
    introducedBy: 'The Weather Loft shakes it down a few minutes after the splice.',
  },
  // What the works run on.
  {
    id: 'fares',
    kind: 'resource',
    design: { atStart: 0 },
    introducedBy: 'The first coins drop when passengers feel the carriage move.',
  },
  {
    id: 'steam',
    kind: 'resource',
    design: { atStart: 4 },
    introducedBy: 'The gauge wakes with the locomotive, once grass is growing. It matters when the fifth machine does not fit.',
  },
  // Machines the player places.
  {
    id: 'crimper',
    kind: 'machine',
    design: {
      placeable: true,
      paceSectionsPerMinute: 16,
      steam: 1,
      price: 8,
      worksOnRuns: ['upright', 'hanging'],
      strikeAt: 0,
      unlockOrder: 1,
      unlockPrice: 0,
    },
    introducedBy: 'It is the only thing to buy after a few turns of the crank.',
  },
  {
    id: 'flocker',
    kind: 'machine',
    design: {
      placeable: true,
      paceSectionsPerMinute: 16,
      steam: 1,
      price: 12,
      worksOnRuns: ['upright', 'hanging'],
      strikeAt: 0.5,
      unlockOrder: 2,
      unlockPrice: 0,
    },
    introducedBy: 'Its dust sheet falls once the first hill has passed the window looking bare.',
  },
  {
    id: 'shepherd',
    kind: 'machine',
    design: {
      placeable: true,
      paceSectionsPerMinute: 8,
      steam: 1,
      price: 120,
      worksOnRuns: ['upright'],
      strikeAt: 0.75,
      unlockOrder: 3,
      unlockPrice: 50,
    },
    introducedBy: 'Its dust sheet is the first one with a price on it, at about minute 1.',
  },
  {
    id: 'planter',
    kind: 'machine',
    design: {
      placeable: true,
      paceSectionsPerMinute: 8,
      steam: 1,
      price: 200,
      worksOnRuns: ['upright'],
      strikeAt: 0.25,
      unlockOrder: 5,
      unlockPrice: 900,
    },
    introducedBy: 'Unlocked at about minute 4, when hills with sheep are all there is and the drums can make things take turns.',
  },
  {
    id: 'village-press',
    kind: 'machine',
    design: {
      placeable: true,
      paceSectionsPerMinute: 5,
      steam: 1,
      price: 900,
      worksOnRuns: ['upright'],
      strikeAt: 0,
      unlockOrder: 7,
      unlockPrice: 5000,
    },
    introducedBy: 'Unlocked at about minute 10, once the Undercroft gives houses the time they need to set.',
  },
  {
    id: 'weather-loft',
    kind: 'machine',
    design: {
      placeable: true,
      paceSectionsPerMinute: 10,
      steam: 1,
      price: 2500,
      worksOnRuns: ['upright'],
      strikeAt: 0,
      unlockOrder: 10,
      unlockPrice: 10000,
      needs: ['splice'],
    },
    introducedBy: 'The first dust sheet after the splice, a few minutes later.',
  },
  {
    id: 'shaker',
    kind: 'machine',
    design: {
      placeable: true,
      paceSectionsPerMinute: 12,
      steam: 0,
      price: 2500,
      worksOnRuns: ['hanging'],
      strikeAt: 0.5,
      unlockOrder: 9,
      unlockPrice: 0,
    },
    introducedBy: 'It comes with the splice. The first one is free, because the land now needs clearing.',
  },
  // Fixed equipment.
  {
    id: 'crank',
    kind: 'machine',
    design: { placeable: false, turnsPerSection: 2 },
    introducedBy: 'It is lit and moving slightly when the game starts, and it is the only thing to touch.',
  },
  {
    id: 'regulator',
    kind: 'machine',
    design: { placeable: false, slowestSectionsPerMinute: 10 },
    introducedBy: 'It replaces the crank when the locomotive takes over, at the end of the first minute.',
  },
  {
    id: 'locomotive',
    kind: 'machine',
    design: { placeable: false, steamAtStart: 4 },
    introducedBy: 'It coughs into life at the end of the first minute and turns the belt from then on.',
  },
  {
    id: 'clack-wheel',
    kind: 'machine',
    design: { placeable: false, beatsPerSection: 2 },
    introducedBy: 'It is seen under the carriage in the first pull-back, faking the sound of a journey.',
  },
  {
    id: 'roll',
    kind: 'machine',
    design: { placeable: false, sections: 360 },
    introducedBy: 'It towers over the train in the first pull-back, and is a little thinner every time the player looks.',
  },
  {
    id: 'great-wheel',
    kind: 'machine',
    design: { notNeeded: 'Its size is with the rest of the shed in src/content/tuning.ts.' },
    introducedBy: 'It carries used land over the edge into the Pit from the first pull-back on.',
  },
  {
    id: 'splicer',
    kind: 'machine',
    design: { placeable: false, uses: 1 },
    introducedBy: 'It is wheeled out when the bell rings and a quarter of the roll is left.',
  },
  {
    id: 'nets',
    kind: 'machine',
    design: { placeable: false, hoistReachBays: 9 },
    introducedBy: 'They drop open under the return run at the splice.',
  },
  {
    id: 'shears',
    kind: 'machine',
    design: { placeable: false, uses: 1 },
    introducedBy: 'They hang behind glass in the first pull-back, with no explanation. The glass opens at the arrival.',
  },
  // Upgrades.
  {
    id: 'carriage',
    kind: 'upgrade',
    design: {
      prices: [280, 2500],
      passengers: [10, 20, 30],
      needs: ['shepherd', 'undercroft'],
    },
    introducedBy: 'The crane lowers a second carriage onto the roof of the first at about minute 4, ten passengers waving.',
  },
  {
    id: 'boiler',
    kind: 'upgrade',
    design: { prices: [500, 1500, 3500, 7000], steam: [4, 6, 8, 10, 12] },
    introducedBy: 'Offered at the steam gauge the first time a machine cannot be placed for want of steam.',
  },
  {
    id: 'gearing',
    kind: 'upgrade',
    design: { prices: [80, 400, 1500], fastestSectionsPerMinute: [16, 24, 36, 54], needs: ['undercroft', 'undercroft', 'splice'] },
    introducedBy: 'Offered at the regulator with the Undercroft, once the belt has room to outrun its machines.',
  },
  // Shafts and mallets take the place of oil and paste, which leave as soon as the interface sells the new ones.
  {
    id: 'oil',
    kind: 'upgrade',
    design: { prices: [1500, 5000, 12000], paceMultiplier: [1, 1.2, 1.4, 1.6], needs: ['undercroft'] },
    introducedBy: 'Offered the first time a machine misses cells for ten seconds in a row.',
  },
  {
    id: 'paste',
    kind: 'upgrade',
    design: { prices: [2000, 6000], setSecondsMultiplier: [1, 0.75, 0.55], needs: ['undercroft'] },
    introducedBy: 'Offered the first time something falls because it had not set.',
  },
  {
    id: 'shafts',
    kind: 'upgrade',
    design: { prices: [1500, 4000], fastRuns: [0, 1, 2], paceMultiplier: 2, steamMultiplier: 1, needs: ['undercroft'] },
    introducedBy: 'Offered the first time a machine misses cells for ten seconds in a row, at about minute 8.',
  },
  // Fittings. A machine carries one at a time.
  {
    id: 'mallet',
    kind: 'fitting',
    design: { fits: ['shepherd', 'planter', 'village-press'], price: 500, needs: ['undercroft'], setSecondsMultiplier: 0.5 },
    introducedBy: 'Offered the first time something falls because it had not set, usually soon after the Undercroft opens.',
  },
  {
    id: 'feeler',
    kind: 'fitting',
    design: {
      fits: ['flocker', 'shepherd', 'planter', 'village-press', 'weather-loft', 'shaker'],
      price: 800,
      needs: ['mountain-strip'],
      feels: ['clear', 'taken', 'hill', 'flat'],
    },
    introducedBy: 'A crate of them comes with the second-hand mountain strip, at about minute 12.',
  },
  {
    id: 'felt',
    kind: 'fitting',
    design: { fits: ['shaker'], price: 1000, needs: ['splice'], keepsGround: true },
    introducedBy: 'Offered at a Shaker, the first time one beats grass off the land along with what stood on it.',
  },
  {
    id: 'plough',
    kind: 'fitting',
    design: { fits: ['crimper'], price: 1500, needs: ['weather-loft'], shovesOff: true },
    introducedBy: 'Offered at a Crimper once the Weather Loft is open, a few minutes after the splice, when old land keeps the Crimper from its work.',
  },
  // Unlocks.
  {
    id: 'undercroft',
    kind: 'unlock',
    design: { unlockOrder: 6, unlockPrice: 2000, opensRuns: ['floor', 'ceiling'] },
    introducedBy: 'The floor under the stage slides open at about minute 5, and the roll sinks two storeys.',
  },
  {
    id: 'peg-drums',
    kind: 'unlock',
    design: { unlockOrder: 4, unlockPrice: 200, pegs: 8 },
    introducedBy: 'Passengers have begun to yawn at the same view. At about minute 3 every machine gets its drum.',
  },
  {
    id: 'mountain-strip',
    kind: 'unlock',
    // The hills it arrives with, one digit for each of its sections. They begin at a different one in every game.
    design: { unlockOrder: 8, unlockPrice: 9000, speedShare: 0.25, wornHills: '111111100011110011111101111100011110' },
    introducedBy: 'It arrives at about minute 13, second-hand from a railway that closed, already joined into a loop, with worn brown hills on it.',
  },
  {
    id: 'splice',
    kind: 'unlock',
    design: { atRollShare: 0, freeShakers: 1, opensRuns: ['return'] },
    introducedBy: 'It happens when the roll is empty, at 13 to 20 minutes. The player pulls the lever, and may pull it early.',
  },
  {
    id: 'station',
    kind: 'unlock',
    design: { partPrices: [7000, 9000, 11000, 13000, 15000, 17000], needs: ['splice'], fare: 2, farePerPart: 1 },
    introducedBy: 'Two laps after the splice, a child asks when they will arrive. The first part is offered then.',
  },
  {
    id: 'arrival',
    kind: 'unlock',
    design: {
      brakeSeconds: 20,
      crawlSectionsPerMinute: 6,
      letGoWithinSections: 1.5,
      pulledInFaster: 2,
      fareBonusPerCountry: 0.1,
    },
    introducedBy: 'The regulator gets a notch marked Stop when the last part of the station is built, at 24 to 37 minutes.',
  },
  {
    id: 'next-run',
    kind: 'unlock',
    design: { keepsakesOffered: 3, keepsakesTaken: 1 },
    introducedBy: 'The train reaches the next shed at the end of a run, and the finished country is laid on the map.',
  },
  // Keepsakes. Each can be taken once, and they add up from run to run.
  {
    id: 'keepsake-pegs',
    kind: 'unlock',
    design: { keepsake: true, opens: ['peg-drums'] },
    introducedBy: 'One of three that are offered at the end of a run, to take along to the next shed.',
  },
  {
    id: 'keepsake-roll',
    kind: 'unlock',
    design: { keepsake: true, rollMultiplier: 1.25 },
    introducedBy: 'One of three that are offered at the end of a run, to take along to the next shed.',
  },
  {
    id: 'keepsake-shepherd',
    kind: 'unlock',
    design: { keepsake: true, machine: 'shepherd', bay: 3 },
    introducedBy: 'One of three that are offered at the end of a run, to take along to the next shed.',
  },
  {
    id: 'keepsake-passengers',
    kind: 'unlock',
    design: { keepsake: true, raises: ['carriage'] },
    introducedBy: 'One of three that are offered at the end of a run, to take along to the next shed.',
  },
  {
    id: 'keepsake-paste',
    kind: 'unlock',
    design: { keepsake: true, raises: ['paste'] },
    introducedBy: 'One of three that are offered at the end of a run, to take along to the next shed.',
  },
  {
    id: 'keepsake-boiler',
    kind: 'unlock',
    design: { keepsake: true, raises: ['boiler'] },
    introducedBy: 'One of three that are offered at the end of a run, to take along to the next shed.',
  },
  // Scenes. Each has a postcard, stamped the first time passengers see it.
  {
    id: 'scene-meadow',
    kind: 'unlock',
    design: { shows: ['grass'], fare: 1 },
    introducedBy: 'The first grass passes the window.',
  },
  {
    id: 'scene-downs',
    kind: 'unlock',
    design: { shows: ['hill', 'grass'], fare: 2 },
    introducedBy: 'Grass grows on the first hill.',
  },
  {
    id: 'scene-pasture',
    kind: 'unlock',
    design: { shows: ['grass', 'sheep'], fare: 3 },
    introducedBy: 'Sheep are put out on flat land.',
  },
  {
    id: 'scene-fell',
    kind: 'unlock',
    design: { shows: ['hill', 'grass', 'sheep'], fare: 6 },
    introducedBy: 'Sheep are put out on a hill, usually the first thing the Shepherd does.',
  },
  {
    id: 'scene-wood',
    kind: 'unlock',
    design: { shows: ['grass', 'trees'], fare: 3 },
    introducedBy: 'Trees are planted on flat land.',
  },
  {
    id: 'scene-hanger',
    kind: 'unlock',
    design: { shows: ['hill', 'grass', 'trees'], fare: 6 },
    introducedBy: 'Trees are planted on a hill.',
  },
  {
    id: 'scene-parkland',
    kind: 'unlock',
    design: { shows: ['grass', 'trees', 'sheep'], fare: 6 },
    introducedBy: 'Trees and sheep share flat land, usually once pegs let the hills pause.',
  },
  {
    id: 'scene-cottages',
    kind: 'unlock',
    design: { shows: ['grass', 'houses'], fare: 3.5 },
    introducedBy: 'The Village Press stamps flat land.',
  },
  {
    id: 'scene-hill-village',
    kind: 'unlock',
    design: { shows: ['hill', 'grass', 'houses'], fare: 7 },
    introducedBy: 'The Village Press stamps a hill.',
  },
  {
    id: 'scene-farm',
    kind: 'unlock',
    design: { shows: ['grass', 'houses', 'sheep'], fare: 7 },
    introducedBy: 'Houses and sheep share flat land.',
  },
  {
    id: 'scene-village',
    kind: 'unlock',
    design: { shows: ['grass', 'trees', 'houses'], fare: 7 },
    introducedBy: 'Trees are planted after houses. In the other order the Press flattens them, which is how players learn about order.',
  },
] as const satisfies readonly Pick<ManifestEntry, 'id' | 'kind' | 'design' | 'introducedBy'>[];

export type EntryId = (typeof entries)[number]['id'];
