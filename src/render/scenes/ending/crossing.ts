/**
 * From the cut to the next shed. The works run backwards once and lay out all the land that the
 * player has made, the train comes down off its rollers, and for the first time it moves.
 */
import { Color, Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { CARRIAGE_CRANE } from '../../../models/parts/crane-measures.ts';
import { TRAIN } from '../../../models/parts/train-parts.ts';
import { CELL_LENGTH, TICKS_PER_SECOND, createState } from '../../../sim/index.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import { inks } from '../../../techart/style/inks.ts';
import type { LightRig } from '../../../techart/style/light-rig.ts';
import { CarriageCamera } from '../../camera/carriage-camera.ts';
import type { CameraDirector } from '../../camera/director.ts';
import { copyPose, createPose } from '../../camera/pose.ts';
import { storeysOf } from '../../feelings.ts';
import type { Routes } from '../../route.ts';
import type { Staging, TrainMove } from '../../staging.ts';
import { CARRIAGE, worksOf } from '../../works.ts';
import type { Works } from '../../works.ts';
import { Props } from '../props.ts';
import type { Cue, EndingStatus, Rolling, Scene, SceneFrame } from '../scenes.ts';
import { frameShots, shotAt } from '../shot-list.ts';
import type { SceneShot } from '../shot-list.ts';
import { Lay } from './lay.ts';
import {
  BEATS, CARD, CAR_AT, CAR_PITCH, DOORWAY, JOURNEY, NEXT_DOOR, STANDS, STOREY, carAt, clamp, craneAt, curledAt, doorsAt, ease, loweredAt, mix, pageInAt, rolledAt,
  runOutAt, setDownAt, share, whenRolled,
} from './plan.ts';
import { EndingSet } from './set.ts';
import { SHEARS, overShears } from './silence.ts';
import { BEST, SEATED, crossingShots } from './shots.ts';

/** The colour of the day behind the page. */
const DAY = new Color(inks.signal.day[1]);
/** The day comes in this far with the page, up to where the painted day begins. */
const BEAM = 53;
/** Metres from the window to the next doors, and on into the dark until no window shows them any more. There the shed is changed. */
const DARK = CAR_AT - NEXT_DOOR + 10;

/** In the order of `endingLines`, and how many seconds each is there to be read. */
const LINES = { off: 3, goodbye: 4, question: 5, answer: 6 } as const;
const SAID_FOR = 2.8;
/** Seconds after the cut from which on it can be skipped. */
const MAY_SKIP = 6;

/** Everything that is made for one ending, for the land that it was made for. */
interface Made {
  strips: ReadonlyState['strips'];
  lay: Lay;
  set: EndingSet;
  props: Props;
  shots: SceneShot[];
  next: ReadonlyState;
  /** When the best of the land passes the window. */
  best: number;
  /** When the first sheep passes the window, or failing that the first tree. */
  bernard: number;
}

export class Crossing implements Scene {
  cues: readonly Cue[] = [];
  #made: Made | null = null;
  readonly #seat = new CarriageCamera();
  readonly #pose = createPose();
  readonly #light = new Vector3();
  #skipped = false;
  #playing = false;
  /** The card lies there, and the next picture is the next run. */
  #over = false;
  /** Another number of carriages has other sounds. */
  #cars = 0;

  time({ state, now }: SceneFrame): number | null {
    if (state.arrival !== 'cut') return null;
    const cars = storeysOf(state);
    if (this.#cars !== cars) this.cues = cuesFor(this.#cars = cars);
    const t = Math.max(0, (now - state.arrivalSince) / TICKS_PER_SECOND);
    return this.#skipped ? Math.max(t, CARD) : t;
  }

  skip(t: number): boolean {
    if (t < MAY_SKIP) return false;
    this.#skipped = true;
    return true;
  }

  ending(_frame: SceneFrame, t: number): EndingStatus {
    const { bernard = Infinity } = this.#made ?? {};
    const lines = [[LINES.off, BEATS.go + 1], [LINES.goodbye, bernard - 0.8], [LINES.question, STANDS + 1.5], [LINES.answer, STANDS + 4.5]] as const;
    const said = lines.find(([, at]) => t >= at && t < at + SAID_FOR);
    return { line: said?.[0] ?? null, card: t >= CARD, bare: true };
  }

  draw({ state, works, calm }: SceneFrame, t: number, stage: Object3D, director: CameraDirector): Staging {
    const { lay, set, props, shots, next, best } = this.#make(state, stage, works);
    const cars = storeysOf(state);
    const inNext = rolledAt(t) >= DARK;
    this.#over = t >= CARD;
    const shot = shots[shotAt(shots, t)]!;
    const riding = shot.calm === 'moves';
    const train = inNext ? arriving(t) : { ...leaving(cars, t), shades: !riding, points: riding && t > best - 1.2 && t < best + 1 ? CHILD : null };
    const moved = shifted(inNext ? worksOf(next) : works, train.cars[0]!);
    this.#seat.update(moved, 0);

    if (!this.#playing) {
      this.#playing = true;
      director.play({ seconds: Infinity, frame: (pose) => void copyPose(pose, this.#pose) }, { then: 'hold', firm: true, cut: true });
    }
    frameShots(shots, CARD, this.#pose, t, calm);

    const outside = shot.outside === true && !inNext;
    set.group.position.set(works.stage.from, works.stage.y, 0);
    set.group.visible = !inNext;
    props.begin(train.shades);
    if (inNext) {
      props.end();
      return { state: next, train, working: { till: share(t, STANDS - 1.6, STANDS - 1) }, works: moved, light: (rig) => lightCarriage(rig, moved) };
    }
    const gone = runOutAt(t, lay.out);
    set.sync(t, outside, -lay.out - 1.5, train.shades);
    this.#bring(props, works, cars, t, outside, train);
    props.end();

    const routes: Routes = [lay.route(gone, curledAt(t)), lay.hidden];
    return {
      ...(t < BEATS.doors && { lamps: [overShears(works, 1)] }),
      routes: outside ? routes : [routes[0]!],
      turned: -gone / 0.5,
      amounts: { 'shed-doors': doorsAt(t), chain: share(t, BEATS.chains, BEATS.chains + 0.8), jack: ease(share(t, BEATS.lower - 1.4, BEATS.lower + 0.3)), 'roller-bed': ease(share(t, BEATS.lower - 1.2, BEATS.lower - 0.1)), shears: shearsAfter(t) },
      working: { till: 0 },
      outside,
      // Nobody sees it go. The camera looks out of the window then.
      cleared: t >= SEATED,
      train,
      works: moved,
      ...(outside && { background: DAY }),
      light: (rig) => this.#shine(rig, works, moved, t, shot),
    };
  }

  /** What the shed does not have: trucks and couplings for the upper carriages, the crane, and both sheds from outside. */
  #bring(props: Props, { stage: { from, y } }: Works, cars: number, t: number, outside: boolean, { cars: at, rolled }: TrainMove): void {
    const foot = CARRIAGE.foot;
    for (let car = 1; car < cars; car++) {
      const { x, y: up } = at[car]!;
      // The trucks come out from under the floor as soon as there is room.
      const out = ease(share(t, setDownAt(car) - 2.2, setDownAt(car) - 1.2));
      if (out > 0) for (const aside of [-CARRIAGE.truck, CARRIAGE.truck]) {
        props.add('carriage-truck', matrix.makeTranslation(from + CAR_AT + x + aside, y + foot + car * STOREY + up + 0.55 * (1 - out), CARRIAGE.z), { travel: rolled / 0.5, amount: 1 });
      }
      if (t >= setDownAt(car)) props.add('coupling', matrix.makeTranslation(from + CAR_AT + x - CAR_PITCH / 2, y + foot + TRAIN.buffer + car * STOREY + up, CARRIAGE.z));
    }
    if (cars > 1 && !outside && t > BEATS.lower - 2) {
      const { x, down, free } = craneAt(cars, t);
      props.add('crane-carriages', matrix.makeTranslation(from + CAR_AT + x, y, 0), { amount: down / CARRIAGE_CRANE.down, working: cars > 2 && t < setDownAt(1) ? 1 : 0, time: free });
    }
    // It is not there yet while the page is blank.
    if (outside && t > BEATS.nextShed) props.add('next-shed', matrix.makeTranslation(from + NEXT_DOOR + DOORWAY.x, y, 0), { amount: 1 });
    if (outside) props.add('shed-outside', matrix.makeTranslation(from, y, 0));
  }

  #shine(rig: LightRig, { stage: { from, y } }: Works, moved: Works, t: number, { outside, sun, calm }: SceneShot): void {
    const { target } = this.#pose;
    if (outside) {
      rig.setDay();
      const { x, half } = sun ?? { x: target.x - from, half: clamp(this.#pose.eye.distanceTo(target) * 0.75, 24, 150) };
      rig.aimSun(this.#light.set(from + x, y, 0), half, half * 0.6, 4096);
    } else {
      rig.openDoors({ x: from + DOORWAY.x, z: DOORWAY.z, width: DOORWAY.width * ease(doorsAt(t)), floor: y + DOORWAY.floor, spring: y + DOORWAY.spring, crown: y + DOORWAY.crown }, 1.5 + BEAM * pageInAt(t));
      rig.aimSun(this.#light.set(from + mix(DOORWAY.x - 10, DOORWAY.x + 20, pageInAt(t)), y, 0), 34, 16);
      // Through the window there is only the stage to be seen, as ever.
      if (calm === 'moves') lightCarriage(rig, moved);
    }
    lightCabin(rig, moved);
  }

  #make(state: ReadonlyState, stage: Object3D, works: Works): Made {
    if (this.#made?.strips !== state.strips) {
      this.#putAway();
      const lay = new Lay(state);
      const best = whenBestPasses(state, lay);
      const origin = new Vector3(works.stage.from, works.stage.y, 0);
      const shots = crossingShots(origin, this.#seat, lay.out, best);
      this.#made = {
        strips: state.strips, lay, shots, set: new EndingSet(stage), props: new Props(stage), next: createState(1),
        best, bernard: whenBernardPasses(state, lay, shots),
      };
    }
    return this.#made;
  }

  leave(_stage: Object3D, director: CameraDirector): void {
    this.#putAway();
    this.#playing = this.#skipped = false;
    // The last picture of one run is the first of the next, but for the room that the card took. A game that was
    // opened instead has its own place for the player.
    if (director.mode !== 'shed') director.startInCarriage(this.#over);
  }

  #putAway(): void {
    this.#made?.set.dispose();
    this.#made?.props.dispose();
    this.#made = null;
  }

  rolling(_frame: SceneFrame, t: number): Rolling | null {
    // Whoever skips it does not hear a journey in one second.
    if (this.#skipped) return null;
    if (t >= BEATS.go) return { on: 'rails', metres: rolledAt(t) };
    if (t < BEATS.run || !this.#made) return null;
    return { on: 'works', metres: Math.max(0, runOutAt(t, this.#made.lay.out)) };
  }

  outdoors(t: number): number {
    const shot = this.#made?.shots[shotAt(this.#made.shots, t)];
    return shot?.outside && rolledAt(t) < DARK ? 1 : 0;
  }
}

/** The child by the window. */
const CHILD = 'sailor';

/**
 * When whatever is best of the land passes the middle of the window, of what can pass while the
 * camera is there. Those who made little should see at least that.
 */
function whenBestPasses({ strips }: ReadonlyState, lay: Lay): number {
  const { land, steps } = strips[0]!;
  let best: number = BEST.else;
  let most = 0;
  for (let t: number = BEST.from; t <= BEST.to; t += 0.1) {
    const middle = Math.round((CAR_AT - rolledAt(t) + lay.out) / CELL_LENGTH);
    // Things in the middle count for more than those at the edge, and of equals the one nearest to the usual moment.
    let worth = 1 - 0.1 * Math.abs(t - BEST.else);
    for (let away = -6; away <= 6; away++) {
      const slot = lay.slotAt(middle + away, steps);
      const stands = 3 * Number(land.sheep[slot] !== 0) + 3 * Number(land.house[slot] !== 0) + 2 * Number(land.tree[slot] !== 0) + Number(land.grass[slot] !== 0);
      worth += stands * (7 - Math.abs(away));
    }
    if (worth > most) [most, best] = [worth, t];
  }
  return best;
}

/** When to say goodbye to him: as the first sheep passes while the camera is at the window, out in the open. */
function whenBernardPasses({ strips }: ReadonlyState, lay: Lay, shots: readonly SceneShot[]): number {
  const { land, steps } = strips[0]!;
  const ride = shots.findIndex(({ outside, calm }) => outside && calm === 'moves');
  const [from, to] = [shots[ride]!.from + 1.2, shots[ride + 1]!.from - 1.6];
  for (const things of [land.sheep, land.tree]) {
    for (let t = from; t < to; t += 0.05) {
      // The window looks at this point of the strip, counted in cells from its far end.
      if (things[lay.slotAt(Math.round((CAR_AT - rolledAt(t) + lay.out) / CELL_LENGTH), steps)]) return t;
    }
  }
  return from + 1;
}

function cuesFor(cars: number): Cue[] {
  const coupled = Array.from({ length: cars - 1 }, (_, i) => ({ at: setDownAt(i + 1), name: 'coupled' }));
  return [
    { at: BEATS.doors - 0.2, name: 'doors' },
    { at: BEATS.laid - 1.3, name: 'settle' },
    { at: BEATS.chains, name: 'chains' },
    { at: BEATS.lower, name: 'lowered' },
    { at: BEATS.whistle, name: 'whistle' },
    { at: BEATS.go, name: 'train' },
    ...coupled,
    ...(cars > 1 ? [{ at: setDownAt(cars - 1) + 0.1, name: 'unhooked' }] : []),
    { at: whenRolled(JOURNEY.whole - JOURNEY.braking), name: 'brakes' },
  ];
}

const matrix = new Matrix4();

/** The train on its way out of its own shed. */
function leaving(cars: number, t: number): TrainMove {
  const at = Array.from({ length: cars }, (_, car) => carAt(car, t));
  return { cars: at, rolled: rolledAt(t), loose: loweredAt(t), landed: at.filter((_, car) => car > 0 && t >= setDownAt(car)).length, there: false, shades: true, points: null, lit: 1, lever: 1, parked: 1 };
}

/**
 * And on its way into the next, where the next run begins. The lever slides back
 * to the middle of the ledge and becomes a crank again, for all to see, and as the wheels stand, the lamps go out.
 */
function arriving(t: number): TrainMove {
  return {
    cars: [{ x: JOURNEY.whole - rolledAt(t), y: 0 }], rolled: rolledAt(t), loose: 0, landed: 0, there: t >= STANDS - 0.3, shades: true, points: null,
    lit: 1 - share(t, STANDS - 0.4, STANDS + 0.2), parked: 1 - share(t, STANDS - 5.5, STANDS - 4.4), lever: 1 - ease(share(t, STANDS - 4.2, STANDS - 2)),
  };
}

/** The blades close, and at once the shears go up and out of the way, so that the cut is seen. */
function shearsAfter(t: number): number {
  if (t < BEATS.snip) return mix(SHEARS.open, SHEARS.cut, t / BEATS.snip);
  // The blow rings out only for a moment.
  if (t < BEATS.snip + 0.35) return mix(SHEARS.cut, SHEARS.lifts, share(t, BEATS.snip + 0.1, BEATS.snip + 0.35));
  return mix(SHEARS.lifts, 1, share(t, BEATS.snip + 0.35, BEATS.snip + 1.5));
}

/** Shadows around the carriage, wherever it is by now. Its roof and walls keep the sun out of it. */
function lightCarriage(rig: LightRig, moved: Works): void {
  const { min, max } = moved.carriage;
  rig.aimSun(new Vector3((min.x + max.x) / 2, moved.stage.y + 1, -1), 19, 11);
  lightCabin(rig, moved);
}

/** The light inside the carriage goes with it. */
function lightCabin(rig: LightRig, { carriage: { min, max } }: Works): void {
  const wall = 0.05;
  rig.setCabin(
    new Vector3(min.x - wall, min.y - wall, min.z + wall),
    new Vector3(max.x + wall, min.y - CARRIAGE.floor + CARRIAGE.roof, max.z - wall),
  );
}

/** The works with the first carriage moved away. */
function shifted(works: Works, { x, y }: { x: number; y: number }): Works {
  const { carriage: { min, max } } = works;
  return { ...works, carriage: { min: { x: min.x + x, y: min.y + y, z: min.z }, max: { x: max.x + x, y: max.y + y, z: max.z } } };
}

