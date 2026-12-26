/**
 * What passengers know: only what has gone past their window, and how fast. Conditions read this
 * and nothing else, which is what keeps passengers from remarking on things they cannot see.
 */

/** A scene from the manifest, without its `scene-` in front. */
export const SCENES = [
  'meadow', 'downs', 'wood', 'hanger', 'pasture', 'fell', 'parkland',
  'cottages', 'hill-village', 'farm', 'village',
] as const;
export type Scene = (typeof SCENES)[number];

/** What can be thin on a section, as the simulation calls it. */
export const THINGS = ['hill', 'grass', 'trees', 'sheep', 'houses'] as const;
export type Thing = (typeof THINGS)[number];

/** One section of land that has just passed the window. */
export interface Passing {
  readonly scene: Scene | 'bare' | 'muddle' | 'station';
  readonly snowy: boolean;
  /** Share of the section each thing covers, 0 to 1. Sheep under snow count as 0. */
  readonly cover: Readonly<Record<Thing | 'snow', number>>;
  /**
   * Why it pays what it pays. `first`: nobody has ever seen this scene before. `seen-last-lap`: it looks
   * as it did when a passenger last saw it, which by night means as it did by day.
   */
  readonly because: 'first' | 'fresh' | 'repeat' | 'seen-last-lap';
  /** What still sways there, if that makes it worth less. */
  readonly loose: 'tree' | 'house' | 'sheep' | null;
}

/** Something passengers notice. Conditions are asked once for each. */
export type Notice =
  | { type: 'land-passed' }
  | { type: 'mountain-passed' }
  | { type: 'second-passed' }
  | { type: 'moved-off' }
  | { type: 'engine-started' }
  | { type: 'mountains-arrived' }
  | { type: 'spliced' }
  | { type: 'station-passed' }
  /** The night carriage hangs for the first time, or has been moved. */
  | { type: 'night-began' }
  | { type: 'night-moved' }
  /** Land, or the station, has passed the night carriage. */
  | { type: 'night-passed' }
  | { type: 'night-station-passed' }
  /** Off the stage and over the Great Wheel, in front of the train. Nothing else that falls is seen. */
  | { type: 'fell'; thing: string }
  /** Once the regulator has come to rest. */
  | { type: 'speed-changed'; by: number }
  | { type: 'carriage-added' }
  | { type: 'came-back' };

export interface Outlook {
  /** Land that has passed the window, newest first. */
  readonly passed: readonly Passing[];
  /** What the land now at the window showed a lap ago. Null before the splice and for a lap after. */
  readonly lapAgo: Passing | null;
  /** Land that has passed the night carriage, newest first. */
  readonly nights: readonly Passing[];
  /** A Shaker beats on the way home, close enough to be heard in bed. */
  readonly banging: boolean;
  /** The mountains that passed last. Null while there are none. */
  readonly behind: Passing | null;
  /** Things that a machine has lately had no time to make. */
  readonly outpaced: ReadonlySet<Thing>;
  /** Sections a minute, which the regulator calls miles an hour. */
  readonly mph: number;
  /** As fast as the train could go at present. */
  readonly topMph: number;
  /** Seconds since the speed last changed, and since the game was opened. */
  readonly secondsAtThisSpeed: number;
  readonly secondsHere: number;
  /** Pegs are to be had, so the land can vary. Before that, sameness is nobody's fault. */
  readonly canVary: boolean;
  /** A plough is at work, so a hill where a house stood is its doing. */
  readonly ploughed: boolean;
  /** The land has been spliced and comes round again. */
  readonly looped: boolean;
  /** Two laps after the splice, passengers want to arrive. */
  readonly wantsToArrive: boolean;
  /** Parts of the station that stand, of six. */
  readonly stationParts: number;
}

/** What only the night carriage notices. Its passengers and those by day do not hear each other. */
export const isByNight = ({ type }: Notice): boolean => type.startsWith('night-');

/** How much land passengers remember: two turns of a peg drum. */
export const MEMORY = 16;
