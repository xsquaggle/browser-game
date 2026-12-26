/**
 * How every recorded sound effect was made: the words, the seed and the request it came
 * from, which takes were kept and how each was cut. Made with Mirelo SFX 2.0
 * (`mirelo_text_to_sfx_2`) through Higgsfield. `npm run audio:master` turns the raw
 * takes into the files in src/audio/recordings.
 */
export interface Take {
  /** Which of the variants that one request returned, from 0. */
  take: number;
  /** Seconds from the start of the raw take. For a blow, just before it lands. */
  from: number;
  seconds: number;
}

export interface Request {
  prompt: string;
  /** What the model was told to leave out. */
  not: string;
  /** Length asked for, in seconds. */
  asked: number;
  variants: number;
  seed: number;
  /** Id of the request at Higgsfield. */
  job: string;
  takes: readonly Take[];
}

export interface Recipe {
  /** Name of the finished files, without the take. */
  name: string;
  /**
   * blow: starts exactly at its first sound, so that it lands on the beat.
   * phrase: starts gently. loop: even all the way, blended into itself by the game.
   * crowd: the takes are single claps, and one file is made of many people clapping them.
   */
  role: 'blow' | 'phrase' | 'loop' | 'crowd';
  requests: readonly Request[];
  /** Removes rumble below this many hertz. */
  highpass?: number;
  /** Playback speed that brings a sound with a pitch into D major. */
  tune?: number;
  /** Seconds of fade at the end. */
  fade?: number;
}

const DRY = ', close microphone, dry, no reverb';
const NOT_SHORT = 'music, melody, speech, words, reverb, echo, hum, hiss, background noise, repeated hits';
const NOT_GEAR = 'music, melody, speech, words, reverb, echo, hum, background noise, engine, repeated hits, bell';
const NOT_LONG = 'music, melody, words';

type Cut = readonly [take: number, from: number, seconds: number];
type Shape = Omit<Recipe, 'name' | 'role' | 'requests'>;

function request(prompt: string, asked: number, variants: number, seed: number, job: string, cuts: readonly Cut[], not: string): Request {
  return { prompt, not, asked, variants, seed, job, takes: cuts.map(([take, from, seconds]) => ({ take, from, seconds })) };
}
/** Four variants of one short sound, recorded close and dry. */
const short = (prompt: string, asked: number, seed: number, job: string, cuts: readonly Cut[]) =>
  request(prompt + DRY, asked, 4, seed, job, cuts, NOT_SHORT);
const long = (prompt: string, asked: number, variants: number, seed: number, job: string, cuts: readonly Cut[]) =>
  request(prompt, asked, variants, seed, job, cuts, NOT_LONG);

const blow = (name: string, shape: Shape, ...requests: Request[]): Recipe => ({ name, role: 'blow', requests, ...shape });
const phrase = (name: string, shape: Shape, ...requests: Request[]): Recipe => ({ name, role: 'phrase', requests, ...shape });
const loop = (name: string, shape: Shape, ...requests: Request[]): Recipe => ({ name, role: 'loop', requests, ...shape });

export const recipes: readonly Recipe[] = [
  // Machines
  blow('crimper', {}, request(
    'One single strike of a heavy wooden mangle roller biting into thick canvas, deep wooden thump with a soft creak' + DRY,
    2, 4, 1101, 'a09431c9-dea2-4e3f-90a8-67f5f628ad4b', [[2, 0.49, 0.34], [0, 1.51, 0.36], [3, 1.32, 0.34]],
    'music, voice, reverb, echo, background noise, multiple hits',
  )),
  blow('planter', { highpass: 70 }, short(
    'One single wooden stake stabbed quickly into packed earth, short hollow thock with a tiny leafy rustle',
    2, 1103, '0caeba12-d9f8-4e43-ba76-ae6e0a70ed73', [[0, 0.53, 0.24], [3, 0.07, 0.24], [2, 1.4, 0.24], [1, 1.34, 0.2]],
  )),
  phrase('flocker', { highpass: 420, fade: 0.08 }, request(
    'One quick soft upward swish, a wide dry brush flicked once across thick felt, short' + DRY,
    1.5, 4, 2102, '9bc6fc07-731d-459c-a5eb-8d029ee69ff0', [[2, 1.17, 0.19], [1, 1.17, 0.17]],
    'music, melody, speech, words, reverb, echo, hum, background noise, repeated hits, crackle',
  )),
  blow('shepherd', { highpass: 60 }, short(
    'One short creak of a wooden crane arm and rope pulley setting a soft woollen load down, gentle padded landing',
    2, 1104, 'e66d679d-5937-4175-9dae-f0d8e3958486', [[0, 1.26, 0.4], [2, 1.18, 0.42], [3, 1.13, 0.4]],
  )),
  phrase('sheep', { highpass: 200, fade: 0.12 }, short(
    'One single short sheep bleat, gentle and slightly comical',
    2, 1105, 'bc8d5273-b7cb-4efe-b3d9-06bcd5950037', [[0, 1.28, 0.7], [1, 1.2, 0.75], [3, 0.13, 0.95]],
  )),
  blow('village-press', {}, short(
    'One single stamp of a heavy drop hammer on a wooden block, deep thud, then a quick light clatter of small wooden shutters unfolding',
    2, 1106, 'b7bf4fa7-3f6a-4a01-b3c7-d0536070e18c', [[1, 0, 0.75], [3, 0.11, 0.6], [2, 0.12, 0.65]],
  )),
  phrase('weather-loft', { highpass: 160, fade: 0.35 }, long(
    'One slow breath of very large leather bellows, air pushed through a fine sieve, soft sifting powder' + DRY,
    3, 4, 1107, 'b9a819a9-c3fc-40af-abf9-deddd5195b8e', [[1, 0.8, 0.85], [0, 1.97, 0.68]],
  )),
  blow('shaker', { highpass: 55 }, short(
    'One single padded felt beater hitting heavy stretched canvas from below, dull thwack with a short loose rattle',
    2, 1108, '2e10c26a-002a-4de8-a50d-eece323cf33e', [[3, 0.57, 0.2], [0, 0.32, 0.22], [1, 0.31, 0.22]],
  )),
  blow('missed', { highpass: 180 }, short(
    'One tiny dry click of an empty wooden mechanism, a small latch falling shut on nothing',
    1, 1109, 'abec4e28-85d2-44c6-a663-045e06b8529a', [[2, 0.68, 0.12], [3, 0, 0.12], [1, 0.79, 0.12]],
  )),
  blow('fall', {}, short(
    'A few small wooden houses and trees dropping together onto a canvas floor, one dull tumbling thump',
    2, 1110, '7cdf114b-09f8-42c4-b5bd-df1b5d0f1ac0', [[0, 0.6, 0.7], [1, 0.57, 0.5], [2, 0.61, 0.7]],
  )),
  blow('place', {}, short(
    'One heavy cast iron machine set down on wooden beams and clamped tight, solid clunk followed by one bolt closing',
    2, 1116, '1fb33e45-2bd0-4b72-9fe2-331a2ef56eb2', [[1, 0.31, 0.8], [3, 1.265, 0.6]],
  )),
  blow('remove', { highpass: 50 }, short(
    'One iron clamp released and a heavy wooden machine lifted away, short clank and creak',
    2, 1117, '07cb83c5-3cd1-41dc-b2e4-ee0cf7704bd2', [[0, 1.48, 0.5], [2, 1.235, 0.6]],
  )),

  // The belt
  blow('clack', { highpass: 60 }, short(
    'One single iron railway wheel knocking over one rail joint, heard through the wooden floor of an old carriage, short dull metallic knock',
    1, 1111, '3d1ee239-c320-417a-bcb6-0e5eda2e178e', [[0, 0.48, 0.28], [3, 0.52, 0.28]],
  )),
  blow('crank', { highpass: 90 },
    request(
      'One single solid click of a heavy iron ratchet, a thick pawl falling into a gear tooth, low and mechanical' + DRY,
      1, 4, 2112, '9fb75d7b-13d0-497b-914a-5b6ee49b1616', [[0, 0.02, 0.3]],
      'music, melody, speech, words, reverb, echo, hum, hiss, background noise, repeated clicks',
    ),
    short('One single click of a large brass ratchet, a metal pawl dropping into a gear tooth as a crank handle turns',
      1, 1112, '249c5931-7f7e-41d7-83e1-fd8ecefc139f', [[2, 0.045, 0.2]]),
  ),
  loop('belt', { highpass: 60 }, long(
    'A wide heavy canvas belt running smoothly over many wooden rollers, continuous steady low rumble with a soft flutter, constant level, no beat',
    10, 2, 1133, 'e6cf664d-1954-44d9-9c1f-a6df3652edd4', [[1, 0.7, 8.6]],
  )),

  // Passengers
  // As generated it rings above 8 kHz, where many people hear little. Played slower, it is a heavier coin.
  blow('fare', { tune: 0.55, highpass: 200 }, short(
    'One single coin dropped into a small tin cash box, short bright clink',
    1.5, 1115, '7a3852f2-5387-4e4d-8d8f-cd5db5cb4c5f', [[1, 0, 0.26], [3, 0.26, 0.3], [0, 0.98, 0.34]],
  )),
  phrase('delight', { highpass: 130, fade: 0.4 }, long(
    'A small group of railway passengers gasp softly in delight together, short warm ooh, no words, close microphone, dry',
    2.5, 4, 1124, 'f8b6036c-7f35-4ed2-9607-47006be43c56', [[0, 0.4, 1.6], [1, 0.25, 1.4], [2, 0.18, 1.5], [3, 0.3, 1.6]],
  )),
  phrase('bored', { highpass: 150, fade: 0.35 }, long(
    'A small group of railway passengers sigh, bored, one of them clears their throat, short, no words, close microphone, dry',
    2.5, 4, 1125, 'bcdcf8a6-1e2b-43b1-8f9d-d698c86620dc', [[0, 0.24, 1.2], [1, 0.25, 1.1], [2, 0.42, 1.3]],
  )),
  phrase('yawn', { highpass: 150, fade: 0.2 }, request(
    'One person gives a long bored yawn, gentle and slightly comical, close microphone, dry',
    2, 4, 1144, '1e9bc848-a1f2-4d83-8c27-285d2150c15d', [[0, 0.12, 1.4], [2, 0.85, 1.1], [3, 0.35, 1.35]],
    'music, melody, words, reverb, echo, background noise',
  )),
  // Asked for a crowd, the model gave a few people clapping one after another. So the crowd is put together here.
  { name: 'applause', role: 'crowd', highpass: 160, requests: [request(
    'A small group of about ten railway passengers clapping warmly and politely in a wooden carriage, starting together, close microphone, dry',
    3, 3, 1140, '3888558f-7083-45ac-9799-9a3f814a52d8',
    [[1, 0, 0.15], [1, 0.55, 0.15], [1, 1.11, 0.15], [2, 0.35, 0.15], [2, 1.01, 0.15], [2, 1.46, 0.15], [2, 2, 0.15], [2, 2.66, 0.15]],
    'music, melody, words, cheering, whistling, large crowd',
  )] },

  // Interface
  blow('press', { highpass: 160 }, short(
    'One single crisp click of a railway ticket punch cutting through card',
    1, 1113, '1e162640-e836-4f44-99e9-a5420dce2dd4', [[2, 0.16, 0.16], [1, 0.55, 0.14]],
  )),
  // Two takes, because jaws bite and then spring open. The cue puts them together.
  blow('punch', { highpass: 200 }, request(
    "One firm squeeze of a heavy steel railway conductor's ticket punch, two quick bright metal clicks right after each other as the jaws bite through thick card and spring open, tiny snip of paper, close microphone, dry, no reverb",
    1, 4, 1701, 'e5a59b99-ffa0-4804-9002-2602f57df318', [[0, 0.625, 0.11], [2, 0.745, 0.09]],
    NOT_SHORT + ', ringing, bell',
  )),
  blow('hover', { highpass: 400 }, short(
    'One very quiet tick of a fingernail on thick card',
    1, 1114, '45830991-6d07-4b52-bc89-fdd5cf041f8a', [[3, 0.755, 0.08]],
  )),
  phrase('open', { highpass: 180, fade: 0.12 }, short(
    'One large stiff paper timetable unfolded quickly',
    1.5, 1120, '6fbed658-b71e-4c06-8b0b-f035518925ad', [[1, 0.54, 0.55], [0, 0.42, 0.75]],
  )),
  blow('refuse', { highpass: 70 }, short(
    'A locked wooden lever that will not move, two short dull knocks',
    1, 1118, '51e132f2-febe-417b-943e-6d41073e504a', [[2, 0, 0.55]],
  )),
  blow('buy', { tune: 0.7, highpass: 60 }, short(
    'One firm rubber stamp on a paper ticket followed at once by one ding of a small brass counter bell',
    2, 1119, '2282ffab-8783-432d-b35a-9a8316091f3b', [[0, 0.36, 0.55]],
  )),
  blow('peg-in', { highpass: 90 }, short(
    'One small wooden peg pushed firmly into a hole, short snug wooden pop',
    1, 1121, '6907ea34-1b56-44b5-86bb-538030191eea', [[3, 0.805, 0.14], [1, 0.35, 0.16]],
  )),
  blow('peg-out', { highpass: 120 }, short(
    'One small wooden peg pulled out of a hole, short light wooden pop',
    1, 1122, 'c8cf0c09-c825-4cd1-876b-8591e3b10f62', [[2, 0.805, 0.12], [0, 0.36, 0.14]],
  )),
  blow('lever', { highpass: 70 }, short(
    'One heavy polished brass lever moved by one notch, smooth solid clunk',
    1, 1123, 'b31d03c1-51e1-48f2-9d6a-f198a154e83d', [[3, 0.335, 0.3], [1, 0.8, 0.18]],
  )),
  blow('stamp', { highpass: 60 }, short(
    'One firm rubber stamp pressed on thick card, soft double thump of ink pad and stamp',
    1, 1143, '45e32f69-21d8-43a2-bfcb-41cf437ab36a', [[3, 0.42, 0.35], [0, 0, 0.35]],
  )),

  // Big moments
  blow('jolt', {}, request(
    'A heavy wooden railway carriage jerks once as a belt starts to move under it, one iron coupling clanks, timber creaks and settles' + DRY,
    2, 3, 1141, 'caefc670-eeba-43be-abaa-1d41207dbea3', [[2, 0.48, 0.9]],
    'music, melody, speech, words, reverb, echo, hum, background noise',
  )),
  phrase('engine', { highpass: 45, fade: 0.8 }, request(
    'A small old steam engine coughs twice, sputters and catches, then settles into a soft steady chuffing, close microphone',
    5, 2, 1142, 'aa71ae83-9f9e-41e0-9c73-19c396e2fbfd', [[1, 0.25, 3.4]],
    'music, melody, words, whistle, bell',
  )),
  phrase('crane', { tune: 0.6, highpass: 90, fade: 0.1 }, request(
    'An overhead workshop crane lowers a heavy load on a chain, smooth quick ratcheting of chain links, close microphone, dry',
    3, 2, 1146, '487ac798-f1a6-4cc7-862a-77e55e614ac7', [[0, 0.93, 1.2]],
    'music, melody, speech, words, reverb, crash, background noise',
  )),
  blow('nets', { highpass: 45 }, request(
    'A large rope net drops open and snaps taut, soft heavy flap and one creak of rope' + DRY,
    2, 3, 1145, 'a555e5dd-afbb-46ec-9caf-ddd45450cb31', [[1, 0.9, 0.6], [0, 0.08, 0.4]],
    'music, melody, speech, words, reverb, echo, hum, background noise',
  )),
  // The bell's strike note lies a third of a half-tone below D.
  blow('warning', { tune: 1.0204, highpass: 150, fade: 1.2 }, long(
    'An old electric railway platform bell ringing urgently, clear steady hammer on brass, close microphone',
    4, 2, 1126, '04f9f26a-d816-450f-9322-3067f1388f0d', [[1, 0.27, 3.6]],
  )),
  // One stroke, brought to A. The cue strikes it twice.
  blow('station-bell', { tune: 0.9244, highpass: 300, fade: 0.9 }, request(
    'A small brass bell on the wall of a country railway station is struck twice by hand, two clear calm single strokes, each left to ring, close microphone, dry, no reverb',
    3, 4, 1702, '3c294d14-af74-4ad3-ba07-c67c4f59ec8f', [[3, 0, 2]],
    'music, melody, speech, words, reverb, echo, hum, background noise, alarm, fast ringing, electric bell, church bell, chimes',
  )),
  // Ten sleepers in the night carriage breathe with these, each at a speed of their own.
  phrase('breath', { highpass: 180, fade: 0.7 }, request(
    'One person fast asleep breathes in softly and then out slowly through the nose, one single calm relaxed breath, close microphone, dry, no reverb',
    4, 4, 1801, '177ca3ba-d662-4fb5-ab87-5c89fea78b03', [[0, 0.65, 2.2], [2, 0.15, 2]],
    'music, melody, speech, words, reverb, echo, hum, background noise, snoring, gasping, panting, sigh, moan, wind',
  )),
  phrase('snore', { highpass: 120, fade: 0.5 }, request(
    'One quiet comfortable little snore of an old gentleman fast asleep, soft rattle breathing in, then a long gentle puff through the lips, close microphone, dry, no reverb',
    4, 4, 1802, '226ad46e-e295-43af-bd4f-83b122881de9', [[1, 0.15, 2.1]],
    'music, melody, speech, words, reverb, echo, hum, background noise, loud snoring, choking, pig, growl',
  )),
  // Only the knock. The paper is that of `open`.
  blow('stands', { highpass: 60 }, request(
    'A big sheet of stiff card springs open like a pop-up book and stands up, quick crisp paper unfolding, then one single wooden knock as it locks into place, close microphone, dry, no reverb',
    2, 4, 1703, '1d4993f8-9df9-4745-98f4-ddb18547d77d', [[0, 1.645, 0.22]],
    NOT_SHORT + ', bell',
  )),
  phrase('undercroft', { highpass: 32, fade: 1 }, long(
    'Two enormous iron shutters and heavy chains rolling open in a vast hall, deep rumble, a long release of steam at the end',
    7, 2, 1127, 'ad1f7e36-3c69-4d2d-b12e-eb55fe68b5ec', [[1, 0, 6.6]],
  )),
  blow('splice', { highpass: 45, fade: 0.15 }, long(
    'A giant sewing machine stitching thick canvas, eight heavy steady stitches, then the thread pulled tight and snapped, close microphone, dry',
    5, 2, 1128, 'bfb04deb-c485-4e31-a06e-26921f05a09b', [[0, 2.85, 0.3]],
  )),
  phrase('glass', { highpass: 110, fade: 0.15 }, request(
    'One small brass framed glass door swings open on a stiff hinge, light glass rattle' + DRY,
    2, 2, 1149, 'd187d32d-c45e-439d-8a7c-c411600af6c5', [[0, 0.15, 0.95]],
    'music, melody, speech, words, reverb, echo, breaking glass, background noise',
  )),
  phrase('shears', { highpass: 250, fade: 0.6 }, request(
    'One huge steel blade drawn slowly out of a metal holder, one long bright ringing scrape that keeps ringing, close microphone, dry',
    3, 3, 2129, '729ed7b4-9e1b-4652-bce7-39e3501b2fcb', [[0, 0.03, 2.95]],
    'music, melody, speech, words, hum, background noise, rumble',
  )),
  phrase('cut', { highpass: 60, tune: 0.85, fade: 0.12 }, request(
    'One enormous pair of steel shears cutting through thick canvas in one single long slow cut, close microphone, dry',
    3, 2, 1130, 'db952410-8b8c-4842-ae8e-ded18fbab9c0', [[0, 1.82, 0.9]], NOT_SHORT,
  )),
  phrase('doors', { highpass: 32, fade: 1.2 }, request(
    'Two huge iron doors of a railway shed roll slowly open, long low rumble on rails, wind coming in at the end',
    6, 2, 1147, '6a554625-6d5e-4c49-83d2-60334c621485', [[0, 0.1, 5.9]],
    'music, melody, words, alarm',
  )),
  phrase('settle', { highpass: 60, fade: 0.5 }, request(
    'An enormous heavy canvas cloth sinks down and lies flat on the ground, long soft sigh of air pushed out, tiny wooden rattles',
    4, 2, 1148, '2fc1edea-ad4d-40f6-83ee-31370cda3be3', [[1, 0.1, 3.8]],
    'music, melody, words, voice, hum',
  )),
  // Three pipes, brought to A, D and F sharp. The upper two stay a third of a half-tone off, as pipes are.
  phrase('whistle', { tune: 0.915, highpass: 200, fade: 0.7 }, long(
    'One steam locomotive whistle, a single long warm chord, outdoors, no other sounds',
    4, 2, 1131, '08930b0d-a07b-445c-88ae-e80503e6e7f5', [[0, 0, 3.9]],
  )),
  phrase('train', { highpass: 35, fade: 2 }, long(
    'An old steam locomotive beginning to move very slowly from standstill, couplings taking up the strain one after another, then first deep slow chuffs, outdoors, no whistle',
    14, 2, 1132, 'c2717f33-1a3f-4c34-84f5-08d5d51e2582', [[1, 0, 5.4]],
  )),

  // The last journey: a real train on real rails
  blow('chains', { tune: 0.85, highpass: 45 }, request(
    'Two heavy iron chains drop onto a thick wooden deck, one single loud clattering crash of iron links that settles at once, close microphone, dry, no reverb',
    2, 4, 1601, '633696cf-621f-430b-9ae0-c49b8c45f92d', [[2, 0.51, 0.3]],
    'music, melody, speech, words, reverb, echo, hum, hiss, background noise, repeated drops',
  )),
  // The rollers let go, and the engine lands a second later.
  blow('lowered', { tune: 0.8, highpass: 28, fade: 0.3 }, short(
    'An enormous iron steam locomotive is let down onto its rails, one short groan of steel, then one single very deep heavy iron landing, springs settle',
    3, 1201, '015b8318-35ca-446c-a45a-b1b016eac695', [[2, 0.36, 1.65]],
  )),
  blow('coupled', { tune: 0.9 }, short(
    'One heavy wooden railway carriage is set down on iron rails, one deep wooden thud together with one iron coupling clank',
    2, 1202, 'f33a47e5-c1a2-44ce-9f49-85cf6f7c6774', [[3, 0.2, 0.5], [1, 0.35, 0.5], [2, 1.28, 0.5]],
  )),
  blow('chuff', { tune: 0.62, highpass: 50, fade: 0.1 }, request(
    'One single slow chuff of an old steam locomotive, one deep soft blast of steam out of the chimney' + DRY,
    2, 4, 1206, 'c57b2c3f-21c7-4b97-b56c-68f82e43c1ae', [[2, 0.66, 0.44], [0, 0.53, 0.4]],
    'music, melody, speech, words, reverb, echo, hum, background noise, repeated hits, whistle',
  )),
  blow('rail', { tune: 0.72, highpass: 40 }, short(
    'One single heavy iron train wheel knocking over one rail joint, short solid low iron knock with a little ring',
    1, 1207, '40c13d68-a85c-4ed1-8c4e-eb994d8a7e62', [[2, 0.2, 0.4], [1, 0.25, 0.4]],
  )),
  loop('rolling', { highpass: 40 }, request(
    'Many heavy iron train wheels rolling smoothly on steel rails at a moderate speed, continuous deep metallic rumble, outdoors, constant level, no rail joints, no beat',
    12, 2, 1205, 'b71ac5d6-6022-4182-9206-4628150bb10c', [[1, 0.2, 10]],
    'music, melody, words, whistle, horn, bell, clacking',
  )),
  phrase('brakes', { highpass: 60, fade: 1.6 }, request(
    'An old steam train brakes gently to a standstill, iron brake blocks rub on the wheels with a low soft grinding that slows down, no loud squeal, at the end one long sigh of released steam',
    8, 3, 1203, '4ece471f-a566-4f3b-ab39-60f74980b17a', [[0, 0.1, 6.6]],
    'music, melody, words, whistle, horn, bell',
  )),
  loop('paper', { tune: 0.85, highpass: 150 }, request(
    'A very wide sheet of thick heavy paper sliding steadily over a wooden floor, continuous dry papery rustle and soft scrape, constant level, no pauses',
    10, 2, 1204, '920e6e1c-1c25-42ed-bbc1-e7ea52eec313', [[0, 0.3, 9.3]],
    'music, melody, words, tearing, crumpling, footsteps',
  )),

  // Fittings: parts that are bolted onto one machine
  blow('seat', { tune: 0.9 }, short(
    'One cast iron bracket dropped onto a thick wooden beam and locking into place, one single short solid clunk',
    2, 1302, '385f9626-20de-410f-ba76-347c7089bf32', [[2, 1.4, 0.32], [0, 1.38, 0.32]],
  )),
  // Most of it lies above 8 kHz as generated. Played slower, it is a bigger nut.
  phrase('nut', { tune: 0.55, highpass: 200, fade: 0.06 }, request(
    'One brass nut spun quickly down a threaded iron bolt, fast light ratcheting whirr that ends in one firm tight stop' + DRY,
    2, 4, 1301, '3e0bd53b-1283-4aba-9721-c40c79d730ea', [[2, 1.05, 0.2], [3, 1.27, 0.2]],
    'music, melody, speech, words, reverb, echo, hum, background noise, electric drill, motor',
  )),
  blow('mallet', { tune: 0.8, highpass: 60 }, short(
    'One single firm tap of a round wooden mallet on the end of a wooden peg, short dry hollow knock',
    1, 1303, '7dd1af5a-7dfd-4c0c-a982-d7c1a3a12689', [[3, 0.86, 0.13], [0, 0.9, 0.09], [2, 0.8, 0.15]],
  )),
  blow('signal', { tune: 0.75, highpass: 90 }, request(
    'A small old railway semaphore signal arm drops onto its iron stop, one single light iron clack with a tiny wire rattle' + DRY,
    2, 4, 1304, 'dcf8830d-ed5d-4ffc-8b3f-671ac5dd1550', [[3, 0, 0.2], [2, 1.3, 0.2], [0, 1.05, 0.2]],
    NOT_SHORT + ', bell',
  )),
  blow('plate', { tune: 0.7, highpass: 120 }, short(
    'One small enamelled metal sign plate flipped over on its hinge, one single light tinny clack',
    1, 1306, '803fd26e-d7de-46b3-8138-c845d907f462', [[3, 0.14, 0.2]],
  )),
  blow('plough', { tune: 0.8, highpass: 80 }, short(
    'A curved iron plough blade shoves quickly across a wooden board covered in canvas, one single short scraping push',
    1, 1501, '409e3d46-016c-4257-a97c-e6b885c62cc9', [[3, 0.47, 0.24], [1, 0.84, 0.18]],
  )),
  // As generated it lies below what a laptop can play.
  blow('felt', { tune: 1.5, highpass: 60 }, short(
    'One single blow of a thick felt covered beater on a stretched carpet, soft padded muffled thump',
    1, 1502, '7a64585f-7aa8-4f0e-bda9-4088711b3ddc', [[0, 0.73, 0.24], [3, 0.24, 0.28]],
  )),

  // The locomotive's power
  // As generated it lies below what a laptop can play.
  blow('stroke', { tune: 1.6, highpass: 60 }, request(
    'One single slow stroke of an old steam engine piston, soft muffled low thump with a short gentle breath of a slide valve' + DRY,
    2, 4, 1403, 'c1b61cbb-841d-44e8-aa9e-2c77a7d6e33f', [[2, 0.2, 0.36]],
    'music, melody, speech, words, reverb, echo, hum, background noise, whistle, clanking, repeated strokes',
  )),
  blow('pipe', { tune: 0.9, highpass: 60 }, request(
    'One tall hollow metal pipe lowered into an iron socket, one single deep hollow metallic thunk' + DRY,
    2, 4, 1404, '9f8bad04-4eba-43e5-9e8b-d6ebd5335964', [[1, 0.24, 0.3]],
    'music, melody, speech, words, reverb, echo, hum, background noise, repeated hits, bell, gong',
  )),
  // Only the end of the slide. At full speed the next gear bites 0.28 s later.
  blow('gear-out', { tune: 0.75, highpass: 80 }, request(
    'A heavy cast iron gear slides sideways out of mesh along a greased iron shaft, short metal scrape that ends in one dull iron clunk' + DRY,
    2, 4, 1401, 'bdaa1477-cc97-4cad-8c81-d0df4c11f677', [[3, 1.22, 0.2]], NOT_GEAR,
  )),
  blow('gear-in', { tune: 0.9 }, request(
    'Two big cast iron gears bite into each other, one single heavy deep iron clunk with a short rattle of teeth' + DRY,
    2, 4, 1402, '2c665e12-63bc-4b9b-a40f-b0ab96ef1ae8', [[2, 0.7, 0.75], [1, 0.67, 0.65]], NOT_GEAR,
  )),

  // Before the splice
  phrase('points', { highpass: 50 }, request(
    'A tall railway points lever is thrown over by hand, heavy iron lever swings and slams into its notch, one single throw' + DRY,
    2, 4, 1505, '14084bda-18d5-46df-a306-bcfa1dc72c2b', [[1, 0.64, 0.7]], NOT_SHORT + ', train',
  )),
  // Without the bump at its end, which was much louder than the wheels.
  phrase('trolley', { highpass: 50, fade: 0.1 }, request(
    'A small heavy workshop trolley with four iron wheels rolls across a wooden floor and stops with a soft bump' + DRY,
    3, 4, 1504, '33dde077-d670-45fe-ad0a-23ccfd10daf4', [[2, 0.22, 1.2]],
    'music, melody, speech, words, reverb, echo, background noise, squeak, engine',
  )),

  // Big things that arrive
  blow('timber', { tune: 0.9, highpass: 32, fade: 0.2 }, request(
    'A colossal timber scaffold as big as a house is set down on a stone cellar floor, one single very deep heavy wooden boom, then the beams creak and settle, close microphone, dry, no reverb',
    3, 4, 1602, 'ad1a696a-3bda-4a56-823a-958a3b453605', [[2, 0, 1.5]],
    'music, melody, speech, words, reverb, echo, hum, hiss, background noise, repeated hits, explosion, thunder',
  )),
  blow('knock', { tune: 0.85, highpass: 80 }, request(
    'Two thick hanging iron chains swing against each other, one single dull heavy clank of big iron links, close microphone, dry, no reverb',
    2, 4, 1603, '2113cc42-c5c6-4972-a876-c6db79e3fe54', [[2, 0.79, 0.27]],
    'music, melody, speech, words, reverb, echo, hum, hiss, background noise, repeated hits, jingle, small chain, bell',
  )),

  // Places
  loop('shed', { highpass: 80 }, long(
    'The quiet interior of an enormous iron and glass railway shed, faint steam in pipes, distant slow drips, air moving, no voices, no birds, constant level',
    14, 2, 1134, 'e400fa9d-0c82-4ef0-b870-b906ff9fe9c9', [[1, 0.2, 13.4]],
  )),
  loop('carriage', { highpass: 110 }, long(
    'Inside an old wooden railway carriage full of quietly murmuring passengers, soft indistinct voices, cloth seats, a newspaper page, constant level, no train sounds',
    14, 2, 1135, '3bec95de-9eb5-4f46-aa15-6da982ea9672', [[1, 0.2, 13.4]],
  )),
  loop('country', { highpass: 110 }, long(
    'Open countryside on a clear morning, light wind in long grass, one distant skylark, faint faraway sheep, no traffic, constant level',
    14, 2, 1136, '7dc02619-6b15-4989-b8b4-e2d7e1387dc8', [[1, 0.2, 13.4]],
  )),
];
