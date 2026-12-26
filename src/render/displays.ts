/**
 * What the model room puts together from several models, because one alone would say little: a crane with nothing in its
 * hook, or a governor without its balls. All of it is put together as in the works, but closer.
 *
 * A display wins over a model of the same name. `src/interface/menu/exhibits.ts` says which of them stand in the room.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ROWS, SEATS } from '../models/bench.model.ts';
import { BAYS as SHAFT_BAYS } from '../models/shaft-rail.model.ts';
import { BAY, WHEEL_RADIUS } from '../models/measures.ts';
import { FACES } from '../models/parts/cast.ts';
import { CART, HOIST_RAIL, UP } from '../models/parts/hoist-measures.ts';
import { FLYWHEEL, GOVERNOR, LINE } from '../models/parts/drive-measures.ts';
import { PLACES } from '../models/parts/night-measures.ts';
import type { Place } from '../models/parts/night-measures.ts';
import { ORGAN } from '../models/parts/organ-measures.ts';
import { LEVEL, MOUNTAINS_Z, RUN } from '../models/parts/shed-measures.ts';
import { CARRIAGE_SIZE, STOREY, TRAIN } from '../models/parts/train-parts.ts';
import { firstLookOf as firstLookOfModel, getModel, varietiesOf } from '../models/registry.ts';
import type { FirstLook } from '../models/types.ts';
import { CELL_LENGTH, stateWith } from '../sim/index.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { raised } from '../techart/animations/crane.animation.ts';
import { CROWNS, strapsFor } from '../techart/animations/sling.animation.ts';
import { fallLasts, fallPose } from '../techart/effects/index.ts';
import type { Fall } from '../techart/effects/index.ts';
import { TEETH, TURNS, lineAt, turned } from '../techart/gearing.ts';
import type { Mood } from '../techart/moods.ts';
import { MACHINE_FEET, governorParts } from './drive.ts';
import { BENCHES } from './feelings.ts';
import { fixturesOf, trainAt } from './fixtures.ts';
import { seatFor } from './hoist-seats.ts';
import { HOP, hopInto } from './hoists.ts';
import { idleInput } from './motion.ts';
import { NIGHT, NIGHT_MODEL, TRUCK, hangAt, nightBay } from './night.ts';
import { phaseOf, seatOf, sideOf } from './sleepers.ts';
import { CORNERS } from './scenes/arrivals/mountains.ts';
import { movesOf } from './table-room.ts';
import { worksOf } from './works.ts';

/** Puts one model on the table, in a moment of its own. */
export type Put = (model: string, at: Matrix4, input: AnimationInput) => void;

export interface Display {
  firstLook?: Pick<FirstLook, 'turn' | 'tilt' | 'hanging' | 'seconds'>;
  /** Models, or parts of them, that may run out of the picture. The rest fills it. */
  beside?: readonly string[];
  /** Spots that belong in the picture, although nothing says so that fills it. */
  within?: readonly Vector3[];
  /** Metres from the floor to what hangs. Everything else stands on it. */
  over?: number;
  /** Where the floor is in the display's own space, if something reaches below it, out of sight. */
  ground?: number;
  /** For something long: the camera comes as near as it can at every turn, and does not stay where all of it fits however it is turned. */
  near?: boolean;
  /** Seconds after which all of it has been seen that moves, if that is more than a few. */
  lasts?: number;
  /** `off` is for how many seconds it has been switched off, less than 0 while it is at work. */
  show(input: AnimationInput, put: Put, off: number): void;
}

const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
const turnedTo = (angle: number, x: number, y: number, z: number) => new Matrix4().makeRotationY(angle).setPosition(x, y, z);
/** From 0 to 1 between two moments, softly. */
const between = (now: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (now - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const share = (i: number) => (i * 0.618) % 1;

/** What passengers on show go through, one after the other. Everybody is somewhere else in it. */
const LIVELY: readonly Mood[] = ['looking', 'hat-up', 'chat', 'applause', 'looking', 'delight', 'puzzled', 'hat-up', 'looking', 'applause'];
const FEELS_FOR = 3.4;

/** The same by night: they wake, look, and nod off again. */
const DROWSY: readonly Mood[] = ['looking', 'startled', 'looking', 'bored', 'asleep', 'asleep', 'startled', 'delight', 'looking', 'bored'];

/** What somebody on show feels. Off work, one after the other falls asleep. */
function feeling(input: AnimationInput, who: number, off: number, moods = LIVELY): AnimationInput {
  const phase = share(who);
  const own = { ...input, phase, side: who % 2 ? -1 : 1, toLever: 0 };
  const asleep = off - phase * 1.6;
  const time = input.time - Math.max(0, asleep) + who * FEELS_FOR * 3 + phase * FEELS_FOR;
  const turn = Math.floor(time / FEELS_FOR);
  const moodAt = (i: number) => moods[((i % moods.length) + moods.length) % moods.length]!;
  if (asleep > 0) return { ...own, mood: 'asleep', moodBefore: moodAt(turn), sinceMood: asleep };
  return { ...own, mood: moodAt(turn), moodBefore: moodAt(turn - 1), sinceMood: time - turn * FEELS_FOR };
}

const cast = Object.values(FACES);

/** All twelve on a grandstand. Whoever looks at them is the view. */
const passengers: Display = {
  firstLook: { turn: 54, tilt: 8 },
  show(input, put, off) {
    put('bench', at(0, 0, 0), input);
    for (const [i, id] of cast.entries()) {
      const { y, z } = ROWS[Math.floor(i / SEATS)]!;
      const x = ((i % SEATS) - (SEATS - 1) / 2) * CARRIAGE_SIZE.seat.apart;
      put(id, turnedTo(-Math.PI / 2, x, y + CARRIAGE_SIZE.seat.height, z), feeling(input, i, off));
    }
  },
};

/** The crane as it brings one kind of machine: its sheet comes off, and on again. */
const lifting = (kind: string): Display => ({
  firstLook: { turn: 16, tilt: 6 },
  beside: ['crane'],
  over: 1.4,
  lasts: 9,
  show(input, put) {
    const now = input.time % 9;
    const amount = -0.8 - 0.06 * Math.sin((now / 9) * Math.PI * 2);
    const hung = at(0, raised(amount), 0);
    put('crane', at(0, 0, 0), { ...input, amount });
    put('sling', hung, { ...input, amount: strapsFor(kind) });
    const off = between(now, 2.4, 3.6) - between(now, 7, 8.2);
    if (off > 0) put(kind, hung, idleInput());
    if (off < 1) put(`dust-sheet-${kind}`, hung, { ...input, amount: off });
  },
});

/** Kinds of machines that the crane brings. The Shaker only ever hangs, and its frame has nothing to lift it by. */
const LIFTED = Object.keys(CROWNS).filter((kind) => kind !== 'shaker');
export const cranes = LIFTED.map((kind) => `crane ${kind}`);

/** Seconds for which the governor runs with each wheel, and in which it is lifted to the next. */
const GEARED = 5;
const LIFTS = 0.7;

/** With one step of gearing after the other. The bigger its wheel, the faster it turns, and the further its balls fly. */
function governor(input: AnimationInput, put: Put): void {
  const step = Math.floor(input.time / GEARED);
  const now = input.time - step * GEARED;
  const steps = TEETH.gearing.length;
  const gearing = step % steps;
  const before = (step + steps - 1) % steps;
  const rise = GOVERNOR.rise(before) + (GOVERNOR.rise(gearing) - GOVERNOR.rise(before)) * (step === 0 ? 1 : between(now, 0, LIFTS));
  put('governor-stand', at(0, 0, 0), input);
  governorParts(gearing, rise, input.travel, input.speed, (model, x, y, z, travel, amount, phase) =>
    put(model, at(x, y, z), { ...input, travel, amount, phase }));
}

/** Seconds for which a line shaft is slow and then fast, in whole sections of the strip. */
const SHAFT_RUNS = 6;

/** The start of a run: the strip turns a drum, that turns the shaft, and the weights at its end show how fast. */
function lineShaft(input: AnimationInput, put: Put): void {
  const long = SHAFT_BAYS * BAY;
  const step = Math.floor(input.time / SHAFT_RUNS);
  const line = { turned: 0, ring: 0 };
  lineAt(input.travel, step % 2 === 1, step === 0 ? null : step * SHAFT_RUNS * input.speed, line);
  const own = { ...input, travel: line.turned, amount: 0 };
  put('shaft-rail', at(0, 0, 0), own);
  put('run-drum', at(LINE.drum.x, LINE.y, 0), { ...input, amount: line.ring, charge: line.turned });
  const x = long - FLYWHEEL.end;
  for (let from = 0; from < long; from += BAY) put('line-shaft', at(from, LINE.y, LINE.z), own);
  for (const from of [0, BAY, x - 0.8]) {
    put('shaft-hanger', at(from, 0, 0), own);
    // The uprights are ready for the machines.
    for (const [place, way] of MACHINE_FEET) put('machine-foot', at(from + BAY / 2, 0, 0).multiply(place), { ...own, travel: way * line.turned });
  }
  put('machine-foot', turnedTo(Math.PI / 2, x, LINE.y, LINE.z), own);
  put('run-flywheel', at(x, LINE.y, LINE.z), own);
  for (let i = 0; i < FLYWHEEL.spokes; i++) {
    const angle = turned(line.turned, TURNS.line) + (i / FLYWHEEL.spokes) * Math.PI * 2;
    put('flywheel-weight', at(x, LINE.y, LINE.z).multiply(new Matrix4().makeRotationZ(angle)), { ...own, amount: line.ring });
  }
}

/** The order in which the boilers say their notes, by pipe, and the seconds from one to the next. */
const TUNE = [0, 2, 4, 1, 3, 0, 3, 1, 4, 2];
const NOTE = 0.32;

function organPipes(input: AnimationInput, put: Put, x: number, y: number, z: number): void {
  const note = Math.floor(input.time / NOTE);
  const open = Math.sin(((input.time - note * NOTE) / NOTE) * Math.PI);
  for (const [i, { x: aside, top }] of ORGAN.pipes.entries()) {
    put('organ-pipe', at(x + aside, y + top, z + ORGAN.pipe.z), { ...input, amount: TUNE[note % TUNE.length] === i ? open : 0 });
  }
}

/** The train as it stands in the shed, up to three storeys of it. The locomotive's end is where the first hook is. */
const train = (storeys: number) => trainAt({ stage: { y: 0 }, carriage: { min: { x: 0 }, max: { x: 0 } } }, storeys);
const isEngine = ({ model, at: { elements } }: { model: string; at: Matrix4 }) => model === 'chain' || elements[12]! < -CARRIAGE_SIZE.reach;
/** What has its own place in the room, or is only there for the player. */
const ELSEWHERE = ['clack-wheel', 'regulator', 'coupling', 'till'];

/** On its rollers, as it has stood for years, with the chains that hold it back. */
function locomotive(input: AnimationInput, put: Put): void {
  for (const placed of train(1)) if (isEngine(placed)) put(placed.model, placed.at, { ...input, amount: 0 });
}

/** People sit so much higher that one sees them over the sills, as in the shed. */
const RAISED = 0.24;

/** Carriages with everybody in them. They face the land, which is at the far side, so one sees them from there. */
const carriages = (storeys: number): Display => ({
  firstLook: { turn: 190, tilt: 8 },
  show(input, put, off) {
    const placings = train(storeys).filter((placed) => !isEngine(placed) && !ELSEWHERE.includes(placed.model));
    for (const { model, at: place } of placings) put(model, place, { ...input, amount: 0 });
    const { x, y, z } = new Vector3().setFromMatrixPosition(placings.find(({ model }) => model === 'carriage')!.at);
    const { seat } = CARRIAGE_SIZE;
    for (let storey = 0; storey < storeys; storey++) {
      for (const [i, hat] of BENCHES[storey]!.entries()) {
        put(FACES[hat], turnedTo(Math.PI / 2, x + (i - (seat.count - 1) / 2) * seat.apart, y + storey * STOREY + TRAIN.floor + seat.height + RAISED, z + seat.z), feeling(input, storey * 7 + i, off));
      }
    }
  },
});

/** How far the night carriage rolls to each side, in metres, how fast it goes to and fro, and the seconds in which it stops. */
const ROLLS = { far: 0.28, pace: 1.7, stops: 3 } as const;
/** How far the caps swing while it does, in radians, and how much the tip lags behind. A cap two metres long is slower. */
const SWINGS = { short: 0.3, long: 0.42, lag: 0.7 } as const;

/**
 * Somebody of the night carriage, in a seat at `seat`. Their cap hangs straight down, whichever way up the table shows them,
 * and swings while they are moved.
 */
function sleeper(input: AnimationInput, put: Put, place: Place, seat: Matrix4, off: number): void {
  const who = PLACES.indexOf(place);
  const phase = phaseOf(who);
  const swings = (place.out ? SWINGS.long : SWINGS.short) * (1 - between(off, 0, ROLLS.stops + 1));
  const back = new Quaternion().setFromRotationMatrix(seat).invert();
  // They lag behind, so the other way up they swing the other way.
  const plumb = (late: number) => new Vector3().copy(input.hangs as Vector3)
    .applyAxisAngle(ACROSS, -input.hangs.y * swings * Math.sin(input.time * ROLLS.pace - late - phase * 0.8)).applyQuaternion(back);
  const own = feeling(input, who, off, DROWSY);
  put(place.model, seat, { ...own, phase, side: sideOf(phase), hangs: plumb(SWINGS.lag), trails: plumb(SWINGS.lag * 2) });
}
const ACROSS = new Vector3(0, 0, 1);
/** A child stands up on the berth, and has no legs. So far down in the mattress nobody sees that. */
const KNEE = 0.2;

function nightCar(input: AnimationInput, put: Put, car: Matrix4, off: number): void {
  const own = { ...input, amount: 0 };
  put(NIGHT_MODEL, car, own);
  for (const side of [-1, 1]) put(TRUCK, at(side * NIGHT.truck, 0, 0).premultiply(car), own);
  for (const place of PLACES) sleeper(input, put, place, seatOf(place, new Matrix4()).premultiply(car), off);
}

/** With all ten in it, on a piece of its rail. It rolls to and fro, so that one sees what the caps do. */
const nightCarriage: Display = {
  firstLook: { turn: 40, tilt: -6, hanging: true },
  near: true,
  show(input, put, off) {
    const rolled = ROLLS.far * Math.sin(input.time * ROLLS.pace) * (1 - between(off, 0, ROLLS.stops));
    put('night-track', at(0, 0, 0), input);
    // As in the works, where it is the other way up: see `NightCarriage`.
    nightCar({ ...input, travel: -rolled / CELL_LENGTH }, put, at(rolled, 0, 0), off);
  },
};

/** So close up one sees whether the ropes touch the rims. In metres. */
const BITES = 0.3;

/** The mountains' own wheels and girders, which came with them, on the ropes that let them down. */
function mountainWorks(input: AnimationInput, put: Put): void {
  const up = 0.6 * Math.sin(input.time * 0.8);
  // The ropes have hold of the rims, so the wheels stand still.
  const own = { ...input, amount: 0, travel: 0, speed: 0 };
  put('mountain-frame', at(0, up, 0), own);
  for (const x of [0, RUN]) put('wheel-mountain', at(x, LEVEL.stage - WHEEL_RADIUS.great + up, MOUNTAINS_Z), own);
  for (const { x, y, z } of CORNERS) put('mountain-rope', at(x, y + up - BITES, z), own);
}

/** The bar behind the splicer holds the strip for a while, and lets go of it. */
const HOLDS = 2.6;

function drawBar(input: AnimationInput, put: Put): void {
  const now = input.time % (HOLDS + 1);
  // It is back as soon as it has flown open, or it would fall off the table.
  put('draw-bar', at(0, 0, 0), { ...input, amount: 0.24 * (between(now, HOLDS, HOLDS + 0.3) - between(now, HOLDS + 0.4, HOLDS + 1)) });
}

/** Metres that a cart goes up and down, out of the picture, and the seconds of one round: when it goes, what falls meanwhile, and when it is back. */
const HOISTED = 13;
const ROUND = { lifts: [0.9, 3.7], falls: [2.9, 3.6], back: [4.9, 7.7], takes: 8.2, lasts: 9.8 } as const;
const RAIL_Z = HOIST_RAIL.z;
/** Two sheep, each on its way from the land overhead into the net. */
const FALLEN = [['sheep', -0.5, 0.6, 3], ['sheep-2', 0.75, -0.9, 8]] as const;

/** One bay of a net, and the cart that fetches what falls into it. The machine that it fetches it for is not in the picture. */
function netAtWork(input: AnimationInput, put: Put): void {
  const now = input.time % ROUND.lasts;
  const { lifts: [lifts, gone], back: [comes, back] } = ROUND;
  const down = HOISTED * (now < comes ? 1 - between(now, lifts, gone) : between(now, comes, back));
  const wheels = HOIST_RAIL.top + HOISTED - down;
  put('net', at(0, 0, 0), { ...input, amount: 1 });
  put('hoist', at(0, HOIST_RAIL.top + HOISTED + CART.ring + UP, RAIL_Z), { ...input, amount: down, sinceStrike: now > lifts && now < gone ? now - lifts : 1e6 });
  for (const [seat, [model, x, z, seed]] of FALLEN.entries()) {
    const seated = seatFor('sheep', seat, 1, new Matrix4()).premultiply(at(0, wheels, RAIL_Z));
    if (now < gone) put(model, seated, input);
    const { geometry } = getModel(model).parts[0]!;
    const fall: Fall = { geometry, from: at(x, HOISTED, z).multiply(new Matrix4().makeRotationZ(Math.PI)), to: turnedTo(seed, x, 0, z), onto: 'net', at: ROUND.falls[seat]!, seed };
    const fell = now - fall.at;
    if (fell < 0) continue;
    const lies = new Matrix4();
    fallPose(fall, Math.min(fell, fallLasts(fall) - 1e-6), lies);
    put(model, hopInto(lies, seated, between(now, ROUND.takes + seat * 0.3, ROUND.takes + seat * 0.3 + HOP), RAIL_Z, new Matrix4()), input);
  }
}

/** The hoist with its cart nearly up, and with as many houses as fit into it. */
function hoist(input: AnimationInput, put: Put): void {
  const amount = 0.35 - 0.3 * Math.cos(input.time * 0.9);
  put('hoist-foot', at(0, 0, 0), input);
  put('hoist', at(0, 0, 0), { ...input, amount });
  for (const [seat, model] of ['house', 'house-2', 'house-3'].entries()) put(model, seatFor('house', seat, 1, new Matrix4()).premultiply(at(0, -UP - CART.ring - amount, 0)), input);
}

/** How far everything in the shed is, once all of it stands. */
const FINISHED: Readonly<Record<string, number>> = { 'return-frame': 1, 'sky-cloth': 1, splicer: 1, net: 1, 'net-mountain': 1 };
/** Its wall has gone down into the floor, and the lever is only there for the player. */
const AWAY = ['undercroft-wall', 'regulator'];
/** The bay at the middle of the night carriage. There it hides neither wheel. */
const NIGHT_BAY = 5;
let finished: { fixtures: ReturnType<typeof fixturesOf>; night: Matrix4 } | undefined;

/** The whole house after the splice, as in a doll's house, with everything in it but the land and the machines. */
function dollsHouse(input: AnimationInput, put: Put, off: number): void {
  if (!finished) {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 30, machines: [] });
    const works = worksOf(state);
    const origin = at(-works.stage.from, -works.stage.y, 0);
    const bay = new Vector3().setFromMatrixPosition(nightBay(state, NIGHT_BAY)!.matrix);
    finished = {
      fixtures: fixturesOf(state, works).filter(({ model }) => !AWAY.includes(model)).map((placed) => ({ ...placed, at: origin.clone().multiply(placed.at) })),
      night: hangAt(bay.x, bay.y, undefined).premultiply(origin),
    };
  }
  for (const { model, at: place } of finished.fixtures) put(model === 'shed' ? 'dolls-house' : model, place, { ...input, amount: FINISHED[model] ?? 0 });
  nightCar(input, put, finished.night, off);
  put('main-drive', at(0, 0, 0), { ...input, amount: 0.6 });
  const { x, y, z } = ORGAN.at;
  organPipes(input, put, x, y, z);
  const { length } = TEETH.gearing;
  governorParts(length - 1, GOVERNOR.rise(length - 1), input.travel, input.speed, (model, ...[gx, gy, gz, travel, amount, phase]) => put(model, at(gx, gy, gz), { ...input, travel, amount, phase }));
}

/** Whatever stands on land in the game does so here, and hangs from it. `size` is that of its piece of land. */
const onLand = (id: string, size: number, firstLook: Display['firstLook'] = {}): Display => ({
  firstLook,
  show(input, put) {
    put('plot', new Matrix4().makeScale(size, size, size), input);
    put(id, at(0, 0, 0), input);
  },
});
const PLOTS: Readonly<Record<string, { size: number; firstLook?: Display['firstLook'] }>> = { sheep: { size: 0.62, firstLook: { turn: 16 } }, tree: { size: 0.72 }, house: { size: 1 } };
const HOLES: Readonly<Record<string, number>> = { 'torn-sheep': 0.6, 'torn-tree': 0.62, 'torn-house': 0.96 };

export const displays: Readonly<Record<string, Display>> = {
  passengers,
  ...Object.fromEntries(cast.map((id, i) => [id, { firstLook: { turn: 14 }, show: (input, put, off) => put(id, at(0, 0, 0), feeling(input, i, off)) } satisfies Display])),
  ...Object.fromEntries(LIFTED.map((kind) => [`crane ${kind}`, lifting(kind)])),
  governor: { lasts: GEARED * TEETH.gearing.length, show: governor },
  corner: {
    firstLook: { turn: 64 },
    show(input, put) {
      put('drive-corner', at(0, 0, 0), input);
      governorParts(0, GOVERNOR.rise(0), input.travel, input.speed, (model, x, y, z, travel, amount, phase) => put(model, at(x, y, z), { ...input, travel, amount, phase }));
    },
  },
  'line-shaft': { firstLook: { turn: 34, tilt: 18 }, show: lineShaft },
  till: {
    firstLook: { turn: 30 },
    show(input, put) {
      put('till', at(0, 0, 0), input);
      put('porthole-wall', at(0, 0, 0), input);
    },
  },
  // Full, and about to be emptied. What is still to come lies under the floor.
  pit: { firstLook: { turn: 100, seconds: 3 }, ground: 0, show: (input, put) => put('pit', at(0, 0, 0), input) },
  organ: {
    ground: 0,
    show(input, put) {
      // Nearly all of the steam is in use, or the lids would not dance.
      put('organ', at(0, 0, 0), { ...input, amount: 0.88 });
      organPipes(input, put, 0, 0, 0);
    },
  },
  locomotive: { firstLook: { turn: 100 }, show: locomotive },
  carriage: carriages(1),
  carriages: carriages(3),
  [NIGHT_MODEL]: nightCarriage,
  ...Object.fromEntries(PLACES.map((place) => [place.model, {
    firstLook: { turn: 94, tilt: -4, hanging: true },
    show(input, put, off) {
      put('berth', at(0, 0, 0), input);
      sleeper(input, put, place, at(0, place.hat === 'bear' ? -KNEE : 0, 0), off);
    },
  } satisfies Display])),
  'wheel-stand': {
    firstLook: { turn: 18 },
    show(input, put) {
      put('wheel-stand', at(0, 0, 0), input);
      put('wheel-great', at(0, 0, 0), input);
      put('wheel-inner', at(0, 0, 0), input);
    },
  },
  'shears at rest': {
    beside: ['rail', 'runner', 'chain'],
    show: (input, put) => put('shears', at(0, 0, 0), { ...input, amount: 0 }),
  },
  net: {
    // Two sheep lie in it, and the cart is about to come.
    firstLook: { seconds: ROUND.back[0] + 0.6 },
    beside: ['hoist', 'sheep', 'sheep-2'],
    within: [-1, 1].map((side) => new Vector3(side * CART.long, HOIST_RAIL.top + CART.ring + 0.3, RAIL_Z)),
    lasts: ROUND.lasts,
    show: netAtWork,
  },
  hoist: { firstLook: { turn: 10 }, lasts: 7, show: hoist },
  'mountain-frame': { beside: ['mountain-rope'], over: 1, lasts: 8, show: mountainWorks },
  'draw-bar': { firstLook: { turn: -20 }, lasts: HOLDS + 1, show: drawBar },
  shed: { firstLook: { turn: 40, tilt: 12 }, near: true, show: dollsHouse },
  ...Object.fromEntries(Object.entries(PLOTS).flatMap(([id, { size, firstLook }]) => varietiesOf(id).map((each) => [each, onLand(each, size, firstLook)]))),
  ...Object.fromEntries(Object.entries(HOLES).map(([id, size]) => [id, onLand(id, size, { tilt: 34 })])),
};

/** Where the turntable of the model room starts, for a model or a display. */
export function firstLookOf(id: string): ReturnType<typeof firstLookOfModel> {
  const display = displays[id];
  if (!display) return firstLookOfModel(id);
  const { turn = 44, hanging = false, tilt = hanging ? -14 : 14, seconds = 0 } = display.firstLook ?? {};
  return { turn, tilt, hanging, seconds };
}

/** Every model that one gets to see of a model or a display. Machines wear two more. */
export function modelsOf(id: string): ReadonlySet<string> {
  const display = displays[id];
  if (!display) return new Set(getModel(id).class === 'machine' ? [id, 'peg-drum', 'work-lamp'] : [id]);
  const models = new Set<string>();
  for (let seconds = 0; seconds <= (display.lasts ?? 0); seconds += 0.5) {
    display.show({ ...idleInput(), time: seconds, travel: seconds, speed: 1 }, (model) => models.add(model), -Infinity);
  }
  return models;
}

/** Whether anything moves by itself, so that it can be switched off. */
export const isAtWork = (id: string): boolean => [...modelsOf(id)].some((model) => movesOf(model) !== null && !getModel(model).firstLook?.still);
