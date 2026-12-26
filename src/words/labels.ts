import type { Feel } from '../sim/index.ts';

/**
 * What the interface is labelled with. Plain, short and in sentence case: labels are read a
 * hundred times, so jokes belong in notices. {n} is a number, formatted by the interface.
 */

export const units = {
  money: '£{n}',
  moneyPerMinute: '£{n} a minute',
  speed: '{n} mph',
  share: '{n}%',
  sections: '{n} sections',
} as const;

/** The standing facts at the top of the screen. */
export const board = {
  fares: 'Fares',
  perMinute: 'A minute',
  steam: 'Steam',
  steamUsed: '{used} of {n}',
  speed: 'Speed',
  roll: 'Left on the roll',
  /** Replaces the roll after the splice. */
  lap: 'Lap',
  passengers: 'Passengers',
} as const;

/** Going between the two views. */
export const views = {
  toCarriage: 'Take a seat',
  toShed: 'Back to work',
  nextWindow: 'Next window',
  wholeWorks: 'See everything',
} as const;

export const regulator = {
  title: 'Regulator',
  slower: 'Slower',
  faster: 'Faster',
  /** The last notch, once the station is finished. */
  stop: 'Stop',
  letGo: 'Let go',
  /** From Stop until the station has come round. */
  waiting: 'Station in {n} s',
} as const;

/** Under the picture on a ticket: why that section paid what it did. */
export const ticketReasons = {
  first: 'Never seen before. Postcard stamped.',
  fresh: 'A fresh view. Full fare.',
  repeat: 'Same view as just before. Half fare.',
  'seen-last-lap': 'Seen here last time round. Half fare.',
  /** Both at once: the reason is `seen-last-lap`, and the share is a quarter. */
  'seen-and-repeated': 'Seen last time round, and just before. Quarter fare.',
  'thin-hill': 'The hill has gaps. They pay for what they see.',
  'thin-grass': 'The grass has gaps. They pay for what they see.',
  'thin-trees': 'The trees have gaps. They pay for what they see.',
  'thin-sheep': 'The flock has gaps. They pay for what they see.',
  'thin-houses': 'The houses have gaps. They pay for what they see.',
  /** What stands there does not hold yet. */
  'sway-trees': 'Swaying trees count half. Plant them earlier, or run slower.',
  'sway-sheep': 'Swaying sheep count half. Put them earlier, or run slower.',
  'sway-houses': 'Swaying houses count half. Put them earlier, or run slower.',
  muddle: 'Too much at once. Two things make a view.',
  bare: 'No grass. Hardly a view at all.',
  /** In place of the two about the last lap: at the window, if the night carriage has seen the place since. */
  'seen-by-night': 'Just as it was by night. Half fare.',
  'seen-by-night-and-repeated': 'As it was by night, and just before. Quarter fare.',
  /** The same for a ticket of the night carriage. */
  'seen-by-day': 'Just as it was by day. Half fare.',
  'seen-by-day-and-repeated': 'As it was by day, and just before. Quarter fare.',
  /** In place of `fresh`, for a place that looked different to whoever saw it last. */
  'new-by-day': 'Different by night, so it is new again. Full fare.',
  'new-by-night': 'It has changed since the day. Full fare.',
} as const;

/** In front of a reason from above, for a place that is new again and still falls short of a full fare. */
export const ticketLeads = { 'new-by-day': 'New again.', 'new-by-night': 'Changed since the day.' } as const;

/** The one line that says what costs the most just now. It names the cause and leaves the cure to the player. */
export const losses = {
  repeat: 'Repeated views cost £{n} a minute',
  'seen-last-lap': 'Views seen last lap cost £{n} a minute',
  'thin-hill': 'Gaps in the hills cost £{n} a minute',
  'thin-grass': 'Gaps in the grass cost £{n} a minute',
  'thin-trees': 'Gaps in the trees cost £{n} a minute',
  'thin-sheep': 'Gaps in the flock cost £{n} a minute',
  'thin-houses': 'Gaps in the houses cost £{n} a minute',
  'sway-trees': 'Swaying trees cost £{n} a minute',
  'sway-sheep': 'Swaying sheep cost £{n} a minute',
  'sway-houses': 'Swaying houses cost £{n} a minute',
  /** At the window, for land that looks as it did by night. */
  'seen-by-night': 'Seen by night already: £{n} a minute less',
  /** In the night carriage, for land that looks as it did by day. */
  'seen-by-day': 'Seen by day already: £{n} a minute less',
  muddle: 'Muddled land costs £{n} a minute',
  bare: 'Bare ground costs £{n} a minute',
  none: 'Passengers have no complaints',
  /** Nothing is wrong, and yet they used to pay far more. */
  less: 'No complaints, but they used to pay £{n} a minute',
} as const;

/** The luggage label on a machine that is chosen. */
export const machineLabel = {
  bay: 'Bay {n}, {run}',
  pace: 'Covers a minute',
  missed: 'Missed last minute',
  steam: 'Steam',
  move: 'Move',
  sell: 'Sell for £{n}',
  buy: 'Buy for £{n}',
  buyAnother: 'Buy another for £{n}',
  free: 'The first one is free',
} as const;

/** What becomes of the things that a machine puts down, from where it stands and at the speed of now. */
export const hold = {
  /** {n} is how long they sway, in seconds. */
  after: 'Holds after {n} s',
  inTime: 'Holds in time',
  sways: 'Sways at the window',
  drops: 'Drops off at the turn',
} as const;

/** Where a machine stands, by the run's id. */
export const runs = {
  near: { stage: 'stage', floor: 'floor', ceiling: 'ceiling', return: 'return' },
  far: { stage: 'mountains', return: 'under the mountains' },
} as const;

/** The label of the night carriage, and the lower halves of the return tickets in the timetable. */
export const night = {
  /** Beside the lower halves, as `pegs.window` is beside the upper ones. */
  row: 'From the berth',
  /** {run} is from `runs.near`. */
  where: 'Bays {from} to {to}, {run}',
  /** Over the two pictures of one place. */
  byDay: 'Seen by day',
  byNight: 'Seen by night',
  /** Under them. It is the view that is paid for, not the place where the carriage hangs. */
  verdicts: {
    same: 'It looks as it did by day, so half fare',
    changed: 'It has changed since the day, so full fare',
    repeat: 'Same view as the one before, so half fare',
    sameAndRepeat: 'As by day, and as just before. Quarter fare',
    nothingYet: 'No land has come past yet',
  },
  /** Of the last eight sections. */
  unchanged: 'Same as by day',
  ofEight: '{n} of 8',
  /** On moving it. */
  roll: 'Rolls along for free',
} as const;

/** What a machine is doing with the land under it. */
export const machineStatus = {
  struck: 'At work',
  busy: 'Too slow for this speed',
  off: 'Resting: no peg here',
  /** Its feeler found something else than it is set to. */
  held: 'Held back by its feeler',
  spared: 'Nothing to do here',
  /** The Crimper, over anything that stands. */
  lifted: 'Something is in the way',
  /** It struck, and nothing took hold. */
  noGrass: 'No grass to stand on',
} as const;

/** What a peg means on each machine, and what its absence means. */
export const pegs = {
  title: 'Pegs',
  /** All machines together. */
  timetable: 'Timetable',
  /** The last row: what passed the window. Under it stands the scene that passed last. */
  window: 'At the window',
  nothingYet: 'No tickets yet',
  allIn: 'All in',
  allOut: 'All out',
  earlier: 'One section earlier',
  later: 'One section later',
  crimper: { peg: 'Hill', gap: 'Flat' },
  /** The Crimper, while it carries a plough. */
  plough: { peg: 'New hill', gap: 'Lift over' },
  flocker: { peg: 'Grass', gap: 'Rest' },
  shepherd: { peg: 'Sheep', gap: 'Rest' },
  planter: { peg: 'Trees', gap: 'Rest' },
  'village-press': { peg: 'Houses', gap: 'Rest' },
  'weather-loft': { peg: 'Snow', gap: 'Rest' },
  shaker: { peg: 'Shake', gap: 'Leave be' },
} as const;

/** Over the two pictures of one place, a lap apart. */
export const laps = { lastLap: 'Last time round', thisLap: 'This time round' } as const;

/** The one part that a machine can carry. */
export const fittings = {
  title: 'Fitting',
  none: 'None fitted',
  fit: 'Fit for £{n}',
  /** Another one is fitted. {n} is what is left to pay, after what the old one pays back. */
  swap: 'Swap for £{n}',
  takeOff: 'Take off for £{n} back',
  /** Between the two sides of a machine's label. */
  turnOver: 'Turn over',
  /** Over what each fitting would add to the fares, or cost. */
  gain: '£ a minute',
  /** Under the name of the one machine that a part would help the most, with that part beside it. */
  would: '+£{n} a minute',
  /** Over the tickets that would come past the window with it. */
  proof: 'What they would see',
  /** Heads the four settings, which finish the sentence. */
  feels: 'Works only where',
  settings: {
    clear: 'Nothing stands',
    taken: 'Something stands',
    hill: 'There is a hill',
    flat: 'The ground is flat',
  } satisfies Record<Feel, string>,
} as const;

/** The lever on the shaft that drives a row of machines. */
export const shafts = {
  /** {run} is from `runs.near`. */
  title: 'Shaft, {run}',
  positions: { slow: 'Slow', fast: 'Fast' },
  /** How many are set to fast, of those that may be. */
  used: '{used} of {n} set to fast',
  /** While the player points at a slow one that may go fast. If none may, `refusals.shafts` says so. */
  slow: 'Slow, and can be set to fast',
  fast: 'Every machine here works at twice the pace',
  /** What moving the lever would change, whichever way it goes. */
  gain: '£{n} more a minute',
  loss: '£{n} less a minute',
} as const;

/** Things under dust sheets, and improvements. */
export const shop = {
  next: 'Next delivery',
  price: '£{n}',
  /** In place of a price of nothing. */
  free: 'Free',
  /** The first machine of its kind, which comes with the drawing under the dust sheet. */
  paid: 'Paid for',
  after: 'After: {name}',
  /** In place of the price, for something that is not delivered before the splice, whatever the player can pay. */
  afterSplice: 'After the splice',
  /** The same for what is not delivered before the land has come round so many times. */
  lapsToGo: 'Laps to go: {n}',
  carriage: 'Seats for {n}',
  boiler: 'Steam for {n}',
  gearing: 'Up to {n} mph',
  shafts: 'Fast shafts: {n}',
  splice: 'Ground without an end',
  stationParts: '{n} of 6 built',
} as const;

/** The parts of the station, in the order they are built. */
export const stationParts = ['Platform', 'Name board', 'Waiting room', 'Roof', 'Awning', 'Clock'] as const;

/** What the station is for, on its ticket. One line for each number of parts that are built. */
export const stationAims = {
  left: [
    'Six parts, and the train can arrive.',
    'Five more parts, and the train can arrive.',
    'Four more parts, and the train can arrive.',
    'Three more parts, and the train can arrive.',
    'Two more parts, and the train can arrive.',
    'One clock, and the train can arrive.',
  ],
  /** For a while after a part has been built, while a string leads from the ticket to it. */
  where: 'It rides on the land, and passes once a lap.',
} as const;

/** Why something cannot be done, by the refusal code of the simulation. */
export const refusals = {
  locked: 'That has not been delivered yet.',
  money: '£{n} short.',
  steam: 'All the steam is spoken for.',
  shafts: 'No more shafts can go fast. Slow one first.',
  taken: 'That bay is taken.',
  'no-such-bay': 'There is nothing to stand on there.',
  train: 'Not there. The passengers would see.',
  /** For a machine in the bays of the night carriage, and for the carriage where there is no room. */
  'train-night': 'The night carriage hangs there.',
  'taken-night': 'It needs three empty bays under the return run.',
  'wrong-way-up': 'It needs the land the right way up.',
  /** For the Shaker, which wants it the other way. */
  'wrong-way-up-shaker': 'It only works on land that hangs.',
  done: 'That is as good as it gets.',
  'out-of-range': 'It does not go that far.',
  /** Never the player's fault. */
  invalid: 'The Company does not follow.',
} as const;

export const settings = {
  title: 'Settings',
  master: 'Overall volume',
  music: 'Music',
  effects: 'Machines',
  ambience: 'Shed and carriage',
  lessMotion: 'Less camera movement',
  detail: 'Detail',
  detailLevels: { auto: 'Automatic', low: 'Plain', medium: 'Good', high: 'Best' },
  /** Puts every label and ticket out of sight, for looking and for pictures. */
  hidePaper: 'Hide the paper',
  keys: [
    { key: 'C', does: 'Take a seat, or go back' },
    { key: 'W A S D', does: 'Slide' },
    { key: 'Q E', does: 'Swing round' },
    { key: 'H', does: 'See everything' },
    { key: '1 to 9', does: 'Take a machine' },
    { key: 'Arrows', does: 'Choose a bay' },
    { key: 'Enter', does: 'Place it there' },
    { key: 'M', does: 'Move it' },
    { key: 'F', does: 'Turn its label over' },
    { key: 'V', does: 'Another of the same kind' },
    { key: 'X', does: 'Sell it' },
    { key: 'Escape', does: 'Put it away' },
    { key: 'P', does: 'Hide the paper' },
  ],
  close: 'Done',
} as const;

export const title = {
  /** The button in the corner, during the game. */
  menu: 'Menu',
  name: 'The Stationary Express',
  company: 'The Great Standing Railway Company',
  motto: 'Sit back. The country will be along shortly.',
  board: 'All aboard',
  resume: 'Resume the journey',
  again: 'Begin again',
  map: 'Map of the line',
  postcards: 'Postcards',
  gallery: 'Model room',
  settings: 'Settings',
  credits: 'Credits',
  back: 'Back',
} as const;

export const gallery = {
  title: 'Model room',
  day: 'By day',
  night: 'By night',
  hanging: 'Hanging',
  atWork: 'At work',
  previous: 'Previous',
  next: 'Next',
} as const;
