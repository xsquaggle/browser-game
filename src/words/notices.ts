/**
 * What the Company has to say, in print. Dry, courteous and sure of itself, two short sentences at
 * most. A notice says what has happened and lets the player work out the rest.
 *
 * Never in the first minute, never two at once, and never over the ending.
 */

export interface Notice {
  /** When it is shown. For whoever wires it up, not for the player. */
  readonly when: string;
  readonly title?: string;
  readonly text: string;
}

export const notices = {
  welcome: {
    when: 'A few seconds after the locomotive has started for the first time.',
    title: 'To the new Superintendent of Scenery',
    text: 'The passengers believe they are travelling. Kindly do not correct them.',
  },
  'platform-full': {
    when: 'The second carriage can be afforded for the first time.',
    text: 'People are waiting on the platform. They have been told that the train is full, though nobody has tried the roof.',
  },
  'no-steam': {
    when: 'A machine is refused for want of steam, the first time.',
    text: 'All the steam is spoken for. The Company suggests a larger boiler, or fewer machines.',
  },
  'first-fall': {
    when: 'Something falls anywhere in the works because it had not set, the first time.',
    text: 'Some scenery has left early. It wants more time the right way up before it is turned over.',
  },
  // In place of `first-fall`: each names what falls, and what would hold it.
  'tree-fell': {
    when: 'A tree falls anywhere in the works because it did not hold yet, the first time.',
    text: 'Trees that still swayed have dropped off where the land turns over. The Company suggests an earlier bay, or less speed.',
  },
  'sheep-fell': {
    when: 'A sheep falls anywhere in the works because it did not hold yet, the first time.',
    text: 'Sheep that still swayed have dropped off where the land turns over. The Company suggests an earlier bay, or less speed.',
  },
  'house-fell': {
    when: 'A house falls anywhere in the works because it did not hold yet, the first time.',
    text: 'Houses that still swayed have dropped off where the land turns over. The Company suggests an earlier bay, or less speed. Nobody was in.',
  },
  mallet: {
    when: 'Something falls because it did not hold yet, and a mallet can be bought. After the notice about what fell.',
    text: "The Company has found a mallet. Fit it on a machine's label, and whatever that machine puts down holds in half the time.",
  },
  undercroft: {
    when: 'The Undercroft has opened.',
    text: 'The Company has found a floor under the floor. Land may now be made downstairs, and will come up upside down.',
  },
  'peg-drums': {
    when: 'The peg drums have been bought.',
    text: 'Passengers were yawning. Every machine now has eight pegs, and may be told when to stop.',
  },
  fittings: {
    when: 'A fitting can be bought for the first time.',
    text: 'The Company has found a drawer of parts. Some machines can carry one, and only one. Turn over the label to choose.',
  },
  shafts: {
    when: 'Line shafts have been bought for the first time.',
    text: 'Each lever makes its row work twice as fast. The Company asks that they not all be pulled, and has made sure of it.',
  },
  mountains: {
    when: 'The mountain strip has arrived.',
    text: 'The Company has bought some mountains, second-hand. The last railway had finished with them.',
  },
  feeler: {
    when: 'The mountain strip has arrived, and a feeler can be bought. After the notice about the mountains.',
    text: 'There was a crate behind the mountains, full of feelers. A machine that carries one looks before it works.',
  },
  'roll-quarter': {
    when: 'The bell rings for the first time: a quarter of the roll is left.',
    text: 'A quarter of the ground is left. The Company had understood that there was no end to it.',
  },
  'roll-last': {
    when: 'The bell will not stop: 8% of the roll is left.',
    text: 'The ground is nearly finished. Please pull the lever on the splicer, or it will see to itself.',
  },
  spliced: {
    when: 'The splice is done.',
    text: 'The ground now has no end. Passengers are delighted, and paying double until it comes round again.',
  },
  'return-tickets': {
    when: 'The night carriage hangs for the first time, once the crane has let go of it.',
    text: 'The Company now sells return tickets. The carriage hangs upside down, and passengers are not to be told.',
  },
  'seen-by-day': {
    when: 'Eight sections in a row have passed the night carriage and looked as they did by day.',
    text: 'Night passengers have recognised the country from the window, and paid half. It may be changed on its way home.',
  },
  'second-lap': {
    when: 'The first lap after the splice is over.',
    text: 'The land is coming back, and passengers remember it. Shaken off and built the same, it is the same. Built differently, it is new.',
  },
  felt: {
    when: 'A Shaker has beaten grass off the land along with what stood on it, and felt can be bought.',
    text: 'The Shaker takes off the grass along with everything else. The Company could put some felt on it.',
  },
  plough: {
    when: 'A plough can be bought, and old land keeps a Crimper from its work.',
    text: 'Old scenery is standing in the way of new hills. The Company is not sentimental, and has found a plough.',
  },
  'station-offered': {
    when: 'Two laps after the splice, once the child has asked.',
    text: 'A child has asked when the train arrives. The Company has checked: once you have built a station. Low fares need not delay it.',
  },
  'station-finished': {
    when: 'The last part of the station stands.',
    text: 'Nearly is ready to be arrived at. The regulator has a new notch, marked Stop.',
  },
  'time-away': {
    when: 'The player comes back after a minute or more. {time} is in words, such as "2 hours".',
    title: 'While you were out',
    text: 'The shed was shut for {time}, and nothing moved. Regular passengers paid £{n} all the same.',
  },
} as const satisfies Record<string, Notice>;

export type NoticeId = keyof typeof notices;

/** Notices that stop the game until the player chooses. */
export const saveNotices = {
  damaged: {
    title: 'Lost property',
    text: 'Your saved journey is damaged and cannot be opened. The Company is sorry, and has a fresh one ready.',
  },
  'too-old': {
    title: 'Change of gauge',
    text: 'Your saved journey is from an earlier version of this railway and no longer fits the rails. A fresh one is ready.',
  },
  'too-new': {
    title: 'Ahead of time',
    text: 'Your saved journey is from a later version of this railway than this page. Reloading may bring the page up to date.',
  },
  'other-tab': {
    title: 'This train has moved',
    text: 'It is running in another tab, and there is only the one train.',
  },
  /** Shown once, and does not stop the game. */
  unavailable: {
    title: 'No left luggage',
    text: 'This browser will not keep anything for us. You may travel, but the journey is lost when this tab closes.',
  },
  /** The same. The last attempt to save did not work. */
  failing: {
    title: 'Left luggage is full',
    text: 'The journey cannot be saved at present. The Company is trying again every few seconds.',
  },
} as const;

export const saveChoices = {
  startAgain: 'Start again',
  reload: 'Reload',
  playHere: 'Play here instead',
  carryOn: 'Carry on',
} as const;

/** Asked before a new game replaces the present one. */
export const newJourney = {
  title: 'Begin again?',
  text: 'This gives up the journey in progress, and nobody will find it afterwards. Countries on the map stay where they are.',
  confirm: 'Begin again',
  cancel: 'Stay aboard',
} as const;

/** In place of the game, where the browser cannot draw it. */
export const noWebGL =
  'This railway needs WebGL 2, which this browser has switched off or does not support. The Company regrets the inconvenience.';
