/**
 * The splice: the end of the strip, which has hung in the Pit all game, is run round to its beginning
 * and sewn to it. From then on nothing that the player makes is ever lost.
 *
 * For the rules it takes no time. So while it is sewn, the works in the picture stand still, and
 * only after the cut to the whole loop does the picture show the game as it is again. Nothing of this
 * is kept: a game that is opened in the middle of it has its loop, and simply runs.
 */
import { Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { CELLS_PER_SECTION, CELL_LENGTH, TICKS_PER_SECOND, cellCount, mainStrip, rollCells, rollShare, slotAt } from '../../../sim/index.ts';
import type { ReadonlyState, SimState } from '../../../sim/index.ts';
import { CarriageCamera } from '../../camera/carriage-camera.ts';
import type { CameraDirector, CameraMode } from '../../camera/director.ts';
import { copyPose, createPose } from '../../camera/pose.ts';
import { frameOn } from '../../route.ts';
import type { Staging } from '../../staging.ts';
import { POOL_OVER_LAND } from '../../shed-light.ts';
import { SHED } from '../../works.ts';
import type { Works } from '../../works.ts';
import { ease, mix, share } from '../ending/plan.ts';
import { Props } from '../props.ts';
import type { Cue, Scene, SceneFrame } from '../scenes.ts';
import { frameShots } from '../shot-list.ts';
import type { SceneShot } from '../shot-list.ts';
import { Lap } from './lap.ts';
import { LooseEnd } from './loose-end.ts';
import { ASIDE, BEATS, OPENS_FIRST, PIT_SINKS, ROLL_SINKS, barAt, lampAt, pitSunkAt, railsAt, ranAt, rollSunkAt, splicerAt, wheelBehind } from './plan.ts';
import { calmSpliceShots, spliceShots } from './shots.ts';

/** A longer step than this between two frames, in seconds, and nobody was looking when it happened. */
const JUMP = 0.5;
/** From here on it can be skipped, in seconds. The hand that pulled the lever may still be on the mouse. */
const MAY_SKIP = 1;

/** The game as it was at the last frame. */
interface Before {
  strips: ReadonlyState['strips'];
  joined: boolean;
  now: number;
  /** Share of the roll that was left. */
  left: number;
  open: boolean;
}

/** Everything that is made for one splice. */
interface Made {
  strips: ReadonlyState['strips'];
  /** Ticks since the game began, when the lever was pulled. */
  since: number;
  /** Seconds that the Undercroft takes to open. */
  opens: number;
  left: number;
  /** The works, standing still while they are sewn. */
  held: SimState;
  end: LooseEnd;
  lap: Lap;
  props: Props;
  shots: SceneShot[];
  calmShots: SceneShot[];
  /** Where the player was. */
  mode: CameraMode;
}

const matrix = new Matrix4();

export class Splice implements Scene {
  readonly cues: readonly Cue[] = [
    { at: 0, name: 'points' },
    { at: BEATS.roll, name: 'roll-down' },
    { at: BEATS.rails, name: 'rails-up' },
    { at: BEATS.end, name: 'loose-end' },
    { at: BEATS.trolley, name: 'trolley' },
    { at: BEATS.closes, name: 'ends-meet' },
    { at: BEATS.blow, name: 'splice' },
  ];
  readonly #seat = new CarriageCamera();
  readonly #pose = createPose();
  #before: Before | null = null;
  /** Ticks since the game began when the lever was pulled, or null. */
  #since: { strips: ReadonlyState['strips']; at: number; opens: number; left: number } | null = null;
  #made: Made | null = null;

  time({ state, works, now }: SceneFrame): number | null {
    const { joined } = mainStrip(state);
    const before = this.#before;
    if (before?.strips !== state.strips) this.#since = null;
    else if (joined && !before.joined && now - before.now < JUMP * TICKS_PER_SECOND) {
      this.#since = { strips: state.strips, at: now, opens: before.open ? 0 : OPENS_FIRST, left: before.left };
    }
    this.#before = { strips: state.strips, joined, now, left: rollShare(state), open: !works.shut };
    if (!this.#since) return null;
    const t = (now - this.#since.at) / TICKS_PER_SECOND - this.#since.opens;
    if (t >= BEATS.over || state.arrival !== 'running') this.#since = null;
    return this.#since && t;
  }

  /** The hand is off the lever, and the player has other plans. */
  skip(t: number): boolean {
    if (t < MAY_SKIP) return false;
    this.#since = null;
    return true;
  }

  bare(): boolean {
    return true;
  }

  still(t: number): boolean {
    return t < BEATS.loop;
  }

  draw({ state, works, calm }: SceneFrame, t: number, stage: Object3D, director: CameraDirector): Staging {
    const made = this.#make(state, works, stage, director);
    const { held, end, lap, props } = made;
    this.#seat.update(works, 0);
    frameShots(calm ? made.calmShots : made.shots, BEATS.over, this.#pose, t, calm);

    const met = t >= BEATS.blow ? made.since + (made.opens + BEATS.blow) * TICKS_PER_SECOND : null;
    const splice = { met, applause: t >= BEATS.applause };
    const amounts = { splicer: splicerAt(t), 'return-frame': railsAt(t) };
    props.begin();
    if (t >= BEATS.loop) {
      props.end();
      lap.sync(null);
      return { splice, amounts };
    }
    held.tick = state.tick;
    const opened = made.opens === 0 ? 1 : share(t, -made.opens, -0.6);
    const route = end.route(ranAt(t, end.from), wheelBehind(t), t >= BEATS.meets);
    this.#bring(made, works, t, opened);
    const last = route.points.length - 1;
    props.add('draw-bar', frameOn(route.points, last - BAR / CELL_LENGTH, 0, matrix), { amount: barAt(t) });
    lap.sync(frameOn(route.points, last, 0, matrix));
    props.end();
    const { x, y } = mainStrip(held).path;
    return {
      state: held,
      hidden: t >= 0 && director.mode === 'shot' ? BELOW : MINE,
      routes: [route],
      lamps: [{ x: x - ASIDE, y: y + LAMP, z: 0, power: lampAt(t), pool: { x: x - ASIDE, y: y + POOL_OVER_LAND, z: 0, radius: LIT } }],
      splice,
      amounts: { ...amounts, 'undercroft-wall': opened, splicer: t < 0 ? splicerAt(0) * ease(share(opened, 0.3, 1)) : amounts.splicer },
    };
  }

  /** The roll and the Pit are no longer there in the rules. */
  #bring({ props, held, left }: Made, { stage }: Works, t: number, opened: number): void {
    const { x, y } = mainStrip(held).path;
    if (rollSunkAt(t) < ROLL_SINKS) props.add('roll', matrix.makeTranslation(x, mix(stage.y, y, opened) - rollSunkAt(t), 0), { amount: left });
    // It empties while the strip is drawn out of it.
    const full = 1 - share(t, BEATS.end, BEATS.end + 1.6);
    if (pitSunkAt(t) < PIT_SINKS) props.add('pit', matrix.makeTranslation(stage.to + PIT, stage.y + SHED.cellar - pitSunkAt(t), 0), { amount: full });
  }

  #make(state: ReadonlyState, works: Works, stage: Object3D, director: CameraDirector): Made {
    const { strips, at, opens, left } = this.#since!;
    if (this.#made?.strips !== strips) {
      this.#putAway();
      const main = mainStrip(state);
      const end = new LooseEnd(main.path, works.stage.y + SHED.cellar);
      const origin = new Vector3(works.stage.from, works.stage.y, 0);
      this.#made = {
        strips, since: at, opens, left, end, held: hold(state, left), lap: new Lap(stage), props: new Props(stage), mode: director.mode,
        shots: spliceShots(origin, this.#seat, end.from), calmShots: calmSpliceShots(origin, this.#seat, end.from),
      };
      // Of no length, so that it is held, and whoever takes hold of the camera gets it.
      director.play({ seconds: 0, frame: (pose) => void copyPose(pose, this.#pose) }, { then: 'hold', firm: true, cut: true });
    }
    return this.#made!;
  }

  leave(_stage: Object3D, director: CameraDirector): void {
    const mode = this.#made?.mode;
    this.#putAway();
    // Whoever has taken the camera keeps it.
    if (director.mode !== 'shot') return;
    director.startInCarriage(false);
    if (mode !== 'carriage') director.leaveCarriage();
  }

  #putAway(): void {
    this.#made?.props.dispose();
    this.#made?.lap.dispose();
    this.#made = null;
  }
}

/** What the scene draws itself. */
const MINE: ReadonlySet<string> = new Set(['roll', 'pit']);
/** And what cannot be seen from the cellar, as long as the camera is ours: the train takes a quarter of all draw calls. */
const BELOW: ReadonlySet<string> = new Set([
  ...MINE, 'locomotive', 'roller-bed', 'chain', 'coupling', 'carriage', 'carriage-inside', 'carriage-truck', 'carriage-saddle', 'jack', 'clack-wheel', 'regulator', 'till',
]);
/** The bar that the strip is drawn by, in metres before its end, and the height of the lamp over the seam. */
const BAR = 0.75;
const LAMP = 5;
/** It lights the seam and the needle as far as this. */
const LIT = 3.3;
/** The middle of the Pit, to the right of the stage. */
const PIT = 10.19;

/** A copy of the game in which the belt stands, with the strip not yet sewn: its beginning lies where the roll ends. */
function hold(state: ReadonlyState, left: number): SimState {
  const held = structuredClone(state) as SimState;
  for (const [i, strip] of held.strips.entries()) {
    strip.speed = strip.moved = 0;
    // The same object, so that nothing is laid out anew.
    strip.path = state.strips[i]!.path as typeof strip.path;
  }
  const main = held.strips[0]!;
  main.joined = false;
  main.roll = Math.round(left * rollCells(state));
  main.phase = 0;
  main.steps = held.splicedAt;
  // Nothing stands on the last bit, or there would be half a hill at the end, and one could look into it.
  const cells = cellCount(main);
  for (let place = cells - CELLS_PER_SECTION; place < cells; place++) {
    const slot = slotAt(main, place);
    for (const kind of ['ground', 'tree', 'house', 'sheep'] as const) main.land[kind][slot] = 0;
  }
  return held;
}
