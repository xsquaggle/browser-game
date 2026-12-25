/**
 * Who speaks in the carriage, by hat, because hats are what tells passengers apart from behind.
 * Each has one way of looking at the world, so that a line can be recognised by its speaker.
 * If nobody aboard wears that hat, anyone may say the line.
 */
export const CAST = {
  sailor: 'A child. Says what is there, and asks what nobody else does.',
  bobble: 'Another child. In competition with the first.',
  topper: 'Has seen better, owned more of it, and is not impressed.',
  bowler: 'Counts things. Notices what is missing, and notes it down.',
  'wide-brim': 'High standards. Would like it done properly.',
  cap: 'Has farmed. Knows what land wants, and says so in plain words.',
  boater: 'On holiday. Pleased with all of it.',
  pillbox: 'Quick and candid. Half listening.',
  cornette: 'A nun. Serene. On first-name terms with the sheep.',
  feather: 'A hiker. Would sooner be out there, walking.',
  turban: 'Has a guidebook, and holds the country to it.',
  scarf: 'Practical. Thinks of washing, weather and lunch.',
} as const;

/**
 * Who speaks in the night carriage, which hangs upside down under the land on its way home. That they
 * never notice is the joke, so no line may come near it. They know that it is night, and that they have a bed.
 */
export const NIGHT_CAST = {
  nightcap: 'Paid for quiet, and is not getting it.',
  curlers: 'Misses nothing, and says what to change in plain words.',
  'eye-mask': 'Has an opinion on every view, without having looked.',
  bear: 'A child who cannot sleep. Speaks for the bear.',
} as const;

export type NightVoice = keyof typeof NIGHT_CAST;
export type Voice = keyof typeof CAST | NightVoice;
export const NIGHT_VOICES = Object.keys(NIGHT_CAST) as NightVoice[];
export const VOICES = [...Object.keys(CAST), ...NIGHT_VOICES] as Voice[];
/** They put a trouble in plain words, the second time that it is mentioned. */
export const PLAIN: readonly Voice[] = ['cap', 'curlers'];

/** What a passenger does while speaking. Each is a posture of the passenger model. */
export type Mood =
  | 'looking'
  | 'bored'
  | 'asleep'
  | 'applause'
  | 'hat-up'
  | 'delight'
  | 'puzzled'
  | 'chat'
  | 'startled'
  | 'cough';

/** Lines by who says them. */
export type Sayings = Readonly<Partial<Record<Voice, readonly string[]>>>;
