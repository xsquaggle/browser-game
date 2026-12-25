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
  muddle: 'Too much at once. Two things make a view.',
  bare: 'No grass. Hardly a view at all.',
} as const;

/** The one line that says what costs the most just now. It names the cause and leaves the cure to the player. */
export const losses = {
  repeat: 'Repeated views cost £{n} a minute',
  'seen-last-lap': 'Views seen last lap cost £{n} a minute',
  'thin-hill': 'Gaps in the hills cost £{n} a minute',
  'thin-grass': 'Gaps in the grass cost £{n} a minute',
  'thin-trees': 'Gaps in the trees cost £{n} a minute',
  'thin-sheep': 'Gaps in the flock cost £{n} a minute',
  'thin-houses': 'Gaps in the houses cost £{n} a minute',
  muddle: 'Muddled land costs £{n} a minute',
  bare: 'Bare ground costs £{n} a minute',
  none: 'Passengers have no complaints',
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

/** Where a machine stands, by the run's id. */
export const runs = {
  near: { stage: 'stage', floor: 'floor', ceiling: 'ceiling', return: 'return' },
  far: { stage: 'mountains', return: 'under the mountains' },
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
  lifted: 'Lifted over what stands',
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
  gain: 'Moving it would bring £{n} more a minute',
  loss: 'Moving it would cost £{n} a minute',
} as const;

/** Things under dust sheets, and improvements. */
export const shop = {
  next: 'Next delivery',
  price: '£{n}',
  /** In place of a price of nothing. */
  free: 'Free',
  after: 'After: {name}',
  carriage: 'Seats for {n}',
  boiler: 'Steam for {n}',
  gearing: 'Up to {n} mph',
  oil: 'Machines {n}% quicker',
  shafts: 'Fast shafts: {n}',
  paste: 'Things set {n}% sooner',
  station: 'Next part: {name}',
  stationParts: '{n} of 6 built',
} as const;

/** The parts of the station, in the order they are built. */
export const stationParts = ['Platform', 'Name board', 'Waiting room', 'Roof', 'Awning', 'Clock'] as const;

/** Why something cannot be done, by the refusal code of the simulation. */
export const refusals = {
  locked: 'That has not been delivered yet.',
  money: '£{n} short.',
  steam: 'All the steam is spoken for.',
  shafts: 'No more shafts can go fast. Slow one first.',
  taken: 'That bay is taken.',
  'no-such-bay': 'There is nothing to stand on there.',
  train: 'Not there. The passengers would see.',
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
