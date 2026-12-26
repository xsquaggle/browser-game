import { tuning } from '../../content/tuning.ts';
import type { Mood } from './cast.ts';
import { MEMORY } from './outlook.ts';
import type { Notice, Outlook, Passing, Scene, Thing } from './outlook.ts';

/**
 * When passengers have something to say. A line in lines.ts belongs to one of these and is only
 * spoken at a moment when its condition holds, so conditions decide what is true.
 *
 * `manner` decides how pressing it is (chatter.ts holds the times):
 * - `at-once`  something just happened. Cuts into a silence, and is not worth saying later.
 * - `once`     the same, and said once in a game.
 * - `trouble`  something is wrong with the land. Repeated while it lasts, more plainly each time.
 * - `remark`   passing the time.
 */
export type Manner = 'at-once' | 'once' | 'trouble' | 'remark';

export interface ConditionRule {
  readonly manner: Manner;
  /** Seconds before it may come up again, if not as usual for its manner. */
  readonly again?: number;
  /** Conditions with the same subject take turns, so that nobody hears about it from all sides. */
  readonly subject?: string;
  /** Its lines build on each other, so they are spoken exactly as written, one after the other. */
  readonly inOrder?: true;
  readonly when: (outlook: Outlook, notice: Notice) => boolean;
}

/** From this share on, a thing is part of the scene. */
const PRESENT = tuning.fares.presentShare;
/** Below this it has visible gaps. */
const FULL = 0.75;

const now = (o: Outlook): Passing | undefined => o.passed[0];

/** Asked for each section that passes, with that section at the window. */
const passing = (manner: Manner, when: (here: Passing, o: Outlook) => boolean): ConditionRule => ({
  manner,
  when(o, notice) {
    const here = now(o);
    return notice.type === 'land-passed' && here !== undefined && when(here, o);
  },
});

const about = (subject: string, rule: ConditionRule): ConditionRule => ({ ...rule, subject });

const happened = (manner: Manner, type: Notice['type']): ConditionRule => ({
  manner,
  when: (_, notice) => notice.type === type,
});

const first = (scene: Scene): ConditionRule =>
  passing('once', (here) => here.scene === scene && here.because === 'first' && !here.snowy);

/** Pays in full, and nothing about it is thin or sways. Only then is praise deserved. */
const wellMade = (here: Passing): boolean =>
  here.because === 'fresh' && here.loose === null && (Object.keys(here.cover) as (Thing | 'snow')[]).every((thing) =>
    here.cover[thing] < PRESENT || here.cover[thing] >= FULL);

const enjoying = (scene: Scene): ConditionRule =>
  passing('remark', (here) => here.scene === scene && !here.snowy && wellMade(here));

/** The section repeats the one before it, and the player has the pegs to change that, or could buy them next. */
const repeats = (here: Passing, o: Outlook): boolean => o.canVary && here.because === 'repeat';
const same = (scene: Scene): ConditionRule =>
  about('sameness', passing('trouble', (here, o) => repeats(here, o) && here.scene === scene));

/**
 * It is there, with gaps, and it was so in two of the last eight sections. A single thin section
 * is only a machine starting up.
 */
const gapsIn = (thing: Thing, here: Passing, o: Outlook): boolean => {
  const gaps = (p: Passing) => p.cover[thing] > 0.1 && p.cover[thing] < FULL;
  return gaps(here) && o.passed.slice(1, 8).filter(gaps).length >= 2;
};
const thin = (thing: Thing): ConditionRule =>
  about('gaps', passing('trouble', (here, o) =>
    gapsIn(thing, here, o) && !o.outpaced.has(thing)));
/** The same, because one machine cannot make it as fast as the land goes by. */
const late = (thing: Thing): ConditionRule =>
  about('gaps', passing('trouble', (here, o) => gapsIn(thing, here, o) && o.outpaced.has(thing)));

/**
 * The same scene in the same place as a lap ago. If a night passenger has seen another one there since, or
 * the other way round, whoever sits at the window by day cannot know it.
 */
const seen = (thing?: Thing): ConditionRule =>
  about('seen', passing('trouble', (here, o) =>
    here.because === 'seen-last-lap' && here.scene !== 'bare' && (o.lapAgo ?? here).scene === here.scene
    && (!thing || here.cover[thing] >= PRESENT)));

/** Land that passengers know has lost a thing since the last lap, or gained it. */
const unlikeLastLap = (thing: Thing, gained: boolean): ConditionRule =>
  about('change', passing('remark', (here, o) =>
    o.lapAgo !== null && !poor(here) && !here.snowy
    && here.cover[thing] >= PRESENT === gained && o.lapAgo.cover[thing] >= PRESENT !== gained));

/** Asked for each section of mountains that passes. */
const behind = (manner: Manner, when: (there: Passing) => boolean, again?: number): ConditionRule => ({
  manner,
  ...(again === undefined ? {} : { again }),
  when: (o, notice) => notice.type === 'mountain-passed' && o.behind !== null && when(o.behind),
});

/** The station passes, with this many of its six parts standing. */
const stationWith = (parts: number): ConditionRule => ({
  manner: 'at-once',
  again: 40,
  when: (o, notice) => notice.type === 'station-passed' && o.stationParts === parts,
});

/** Asked for each section that passes the night carriage. */
const byNight = (manner: Manner, when: (here: Passing, o: Outlook) => boolean, again?: number): ConditionRule => ({
  manner,
  ...(again === undefined ? {} : { again }),
  when: (o, notice) => notice.type === 'night-passed' && o.nights[0] !== undefined && when(o.nights[0], o),
});
/** Something to look at from bed. Only one of these a minute, whichever has come up least. */
const bedtime = (thing: Thing): ConditionRule =>
  about('bedtime', byNight('remark', (here) => here.scene !== 'muddle' && here.cover[thing] >= PRESENT));

/** Something is wrong with it that passengers would remark on. */
const poor = (p: Passing): boolean =>
  p.scene === 'bare' || p.scene === 'muddle' || p.cover.grass < FULL;

export const conditions = {
  'not-moving': {
    inOrder: true,
    manner: 'trouble',
    again: 5,
    when: (o, notice) => notice.type === 'second-passed' && o.mph === 0 && o.passed.length === 0 && o.secondsHere > 12,
  },
  'we-are-off': happened('once', 'moved-off'),
  'engine-starts': happened('once', 'engine-started'),
  'first-hill': passing('once', (here, o) =>
    here.scene === 'bare' && here.cover.hill >= PRESENT && !o.passed.slice(1).some((p) => p.cover.grass >= PRESENT)),

  'first-meadow': first('meadow'),
  'first-downs': first('downs'),
  'first-wood': first('wood'),
  'first-hanger': first('hanger'),
  'first-pasture': first('pasture'),
  'first-fell': first('fell'),
  'first-parkland': first('parkland'),
  'first-cottages': first('cottages'),
  'first-hill-village': first('hill-village'),
  'first-farm': first('farm'),
  'first-village': first('village'),
  'first-snow': passing('once', (here) => here.snowy),
  'first-mountains': happened('once', 'mountains-arrived'),

  meadow: enjoying('meadow'),
  downs: enjoying('downs'),
  wood: enjoying('wood'),
  hanger: enjoying('hanger'),
  pasture: enjoying('pasture'),
  fell: enjoying('fell'),
  parkland: enjoying('parkland'),
  cottages: enjoying('cottages'),
  'hill-village': enjoying('hill-village'),
  farm: enjoying('farm'),
  village: enjoying('village'),
  snowy: passing('remark', (here) => here.snowy && wellMade(here)),
  mountains: behind('remark', (there) => there.scene !== 'bare'),
  'same-peak': behind('remark', (there) => there.because === 'seen-last-lap', 120),

  bare: about('bare', passing('trouble', (here) => here.scene === 'bare' && here.cover.hill < PRESENT)),
  'bare-hill': about('bare', passing('trouble', (here) => here.scene === 'bare' && here.cover.hill >= PRESENT)),
  'thin-hills': thin('hill'),
  'thin-grass': thin('grass'),
  'thin-trees': thin('trees'),
  'thin-sheep': thin('sheep'),
  'thin-houses': thin('houses'),
  'late-hills': late('hill'),
  'late-grass': late('grass'),
  'late-trees': late('trees'),
  'late-sheep': late('sheep'),
  'late-houses': late('houses'),
  // Sheep hold before they reach the window, wherever a Shepherd stands.
  'sway-trees': about('sway', passing('trouble', (here) => here.loose === 'tree')),
  'sway-houses': about('sway', passing('trouble', (here) => here.loose === 'house')),
  muddle: passing('trouble', (here, o) => here.scene === 'muddle' && o.passed.slice(1, 8).some((p) => p.scene === 'muddle')),
  /** Snow has just covered land that had sheep on it a moment ago. */
  'hidden-sheep': passing('trouble', (here, o) =>
    here.snowy && here.cover.sheep === 0 && o.passed.some((p) => p.cover.sheep >= PRESENT)),
  /** Machines lift over whatever stands, so a crowded loop loses its hills. */
  'no-more-hills': passing('trouble', (here, o) =>
    o.looped && here.cover.hill < PRESENT
    && o.passed.slice(0, 8).every((p) => p.cover.hill < PRESENT)
    && o.passed.slice(8).some((p) => p.cover.hill >= PRESENT)),

  'bare-mountains': behind('trouble', (there) => there.scene === 'bare', 100),

  same: about('sameness', passing('trouble', (here, o) =>
    repeats(here, o) && here.scene !== 'bare' && here.scene !== 'muddle')),
  'same-meadow': same('meadow'),
  'same-downs': same('downs'),
  'same-wood': same('wood'),
  'same-hanger': same('hanger'),
  'same-pasture': same('pasture'),
  'same-fell': same('fell'),
  'same-parkland': same('parkland'),
  'same-cottages': same('cottages'),
  'same-hill-village': same('hill-village'),
  'same-farm': same('farm'),
  'same-village': same('village'),
  yawn: about('sameness', passing('trouble', (here, o) =>
    repeats(here, o) && here.scene !== 'bare' && o.passed.length === MEMORY
    && o.passed.every((p) => p.scene === here.scene && p.snowy === here.snowy))),

  'seen-it': seen(),
  'seen-hills': seen('hill'),
  'seen-trees': seen('trees'),
  'seen-sheep': seen('sheep'),
  'seen-houses': seen('houses'),

  /** The first houses that a plough has shoved off, when the hill it left there comes past. */
  'house-ploughed': passing('once', (here, o) =>
    o.ploughed && o.lapAgo !== null && o.lapAgo.cover.houses >= PRESENT
    && here.cover.houses === 0 && here.cover.hill >= PRESENT),

  /** The player has made something else of land that passengers know. */
  changed: about('change', passing('remark', (here, o) =>
    o.lapAgo !== null && o.lapAgo.scene !== here.scene && wellMade(here))),
  'hill-gone': unlikeLastLap('hill', false),
  'trees-gone': unlikeLastLap('trees', false),
  'sheep-gone': unlikeLastLap('sheep', false),
  'houses-gone': unlikeLastLap('houses', false),
  'hill-new': unlikeLastLap('hill', true),
  'trees-new': unlikeLastLap('trees', true),
  'sheep-new': unlikeLastLap('sheep', true),
  'houses-new': unlikeLastLap('houses', true),

  /** Over the Great Wheel. Sheep hold long before they get there. */
  'houses-fall': about('fall', { manner: 'at-once', when: (_, notice) => notice.type === 'fell' && notice.thing === 'house' }),
  'trees-fall': about('fall', { manner: 'at-once', when: (_, notice) => notice.type === 'fell' && notice.thing === 'tree' }),

  faster: { manner: 'at-once', when: (_, notice) => notice.type === 'speed-changed' && notice.by > 0 },
  slower: { manner: 'at-once', when: (_, notice) => notice.type === 'speed-changed' && notice.by < 0 },
  /** Only while every machine keeps up. Otherwise going slowly is wise. */
  crawling: {
    manner: 'trouble',
    when: (o, notice) =>
      notice.type === 'second-passed' && o.mph > 0 && o.mph <= 18 && o.mph <= o.topMph / 2
      && o.outpaced.size === 0 && o.secondsAtThisSpeed > 45,
  },
  flying: passing('remark', (_, o) => o.mph >= 45),

  // Not before there are pegs: the first land of all was never broken, only new.
  mended: passing('at-once', (here, o) =>
    o.canVary && !poor(here) && o.passed.length >= 8
    && o.passed.slice(1, 3).every((p) => !poor(p))
    && o.passed.slice(3, 8).every(poor)),

  spliced: happened('once', 'spliced'),
  'are-we-nearly-there': {
    manner: 'once',
    when: (o, notice) => notice.type === 'second-passed' && o.wantsToArrive && o.stationParts === 0,
  },
  'wants-to-arrive': {
    manner: 'trouble',
    again: 90,
    when: (o, notice) => notice.type === 'second-passed' && o.wantsToArrive && o.stationParts === 0,
  },
  'station-1': stationWith(1),
  'station-2': stationWith(2),
  'station-3': stationWith(3),
  'station-4': stationWith(4),
  'station-5': stationWith(5),
  'station-6': stationWith(6),

  'night-begins': happened('once', 'night-began'),
  'night-moves': happened('at-once', 'night-moved'),
  'night-as-by-day': byNight('trouble', (here) => here.because === 'seen-last-lap' && here.scene !== 'bare'),
  'night-repeats': byNight('trouble', (here) => here.because === 'repeat' && here.scene !== 'bare' && here.scene !== 'muddle'),
  /** Cleared on its way. Where it was bare by day as well, those who sat at the window have said so. */
  'night-bare': byNight('trouble', (here, o) => here.scene === 'bare' && !o.passed.some((p) => p.scene === 'bare')),
  'night-muddle': byNight('trouble', (here) => here.scene === 'muddle'),
  'night-changed': byNight('remark', wellMade),
  'night-hills': bedtime('hill'),
  'night-trees': bedtime('trees'),
  'night-sheep': bedtime('sheep'),
  'night-houses': bedtime('houses'),
  'night-station': { manner: 'at-once', again: 40, when: (_, notice) => notice.type === 'night-station-passed' },
  'night-banging': byNight('remark', (_, o) => o.banging, 150),
  'night-flying': byNight('remark', (_, o) => o.mph >= 45, 150),
  'night-asleep': byNight('remark', () => true, 150),

  'more-passengers': happened('at-once', 'carriage-added'),
  'back-again': happened('at-once', 'came-back'),
} as const satisfies Record<string, ConditionRule>;

export type Condition = keyof typeof conditions;
export const CONDITIONS = Object.keys(conditions) as Condition[];

/** What the speaker does. Conditions that are not listed take the one for their manner. */
const MOODS: Readonly<Record<Manner, Mood>> = {
  once: 'delight',
  'at-once': 'puzzled',
  trouble: 'chat',
  remark: 'looking',
};
const MOOD_FOR: Readonly<Partial<Record<Condition, Mood>>> = {
  'not-moving': 'cough',
  'house-ploughed': 'puzzled',
  'engine-starts': 'startled',
  'first-village': 'hat-up',
  'first-mountains': 'hat-up',
  bare: 'puzzled',
  'sway-trees': 'puzzled',
  'sway-houses': 'puzzled',
  muddle: 'puzzled',
  'hidden-sheep': 'puzzled',
  'no-more-hills': 'puzzled',
  yawn: 'asleep',
  crawling: 'bored',
  'same-peak': 'puzzled',
  faster: 'startled',
  slower: 'looking',
  flying: 'startled',
  mended: 'applause',
  spliced: 'applause',
  'wants-to-arrive': 'bored',
  'station-2': 'delight',
  'station-6': 'hat-up',
  'night-begins': 'startled',
  'night-moves': 'startled',
  'night-repeats': 'bored',
  'night-muddle': 'puzzled',
  'night-bare': 'puzzled',
  'night-sheep': 'asleep',
  'night-banging': 'startled',
  'night-flying': 'startled',
  'night-asleep': 'asleep',
  'more-passengers': 'chat',
  'back-again': 'chat',
};

export function moodFor(condition: Condition): Mood {
  if (condition.startsWith('same')) return MOOD_FOR[condition] ?? 'bored';
  if (condition.startsWith('seen')) return 'puzzled';
  return MOOD_FOR[condition] ?? MOODS[conditions[condition].manner];
}

/** Every condition that holds at this moment. */
export function holding(outlook: Outlook, notice: Notice): Condition[] {
  return CONDITIONS.filter((condition) => conditions[condition].when(outlook, notice));
}
