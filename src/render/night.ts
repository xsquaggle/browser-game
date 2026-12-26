/**
 * The night carriage: a sleeping car that hangs in front of the return run, wheels up, and rolls along a rail there.
 * The player takes it by hand, and it follows the pointer from place to place.
 */
import { Box3, Matrix4, Plane, Vector3 } from 'three';
import type { Ray } from 'three';
import { NIGHT_RAIL } from '../models/parts/shed-measures.ts';
import { hasModel } from '../models/registry.ts';
import { CELL_LENGTH, MAIN, TICKS_PER_SECOND, nightBays } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import type { InstanceLook } from './instance-pool.ts';
import { idleInput } from './motion.ts';
import type { Staging } from './staging.ts';

/** What the player can click and carry: a machine, by its number, or the night carriage. */
export type Chosen = number | 'night';

export const NIGHT_MODEL = 'night-carriage';
const TRUCK = 'carriage-truck';
const RUN = 'return';

/**
 * Its place and size, agreed with whoever models it. Heights are above the strip, which hangs its land down there, and `z` is
 * its middle. It is further forward than the train, because the line shaft and the legs of the Great Wheel are in between.
 */
export const NIGHT = { z: NIGHT_RAIL.z, length: 10.8, width: 2.6, rail: NIGHT_RAIL.over, roof: -2.3, truck: 3.1 } as const;
/** From the treads of its wheels to its middle, about which a scene turns it over. */
const MIDDLE = (NIGHT.rail - NIGHT.roof) / 2;

/** How fast it closes in on where it should be, per second, and the most metres that it rolls in one. */
const FOLLOW = 12;
const FASTEST = 34;

const facing = new Plane(new Vector3(0, 0, 1), -NIGHT.z);
const hit = new Vector3();

/** The bay at its middle if it hangs here, or null if it can hang nowhere there. */
export function nightBay(state: ReadonlyState, middle: number): Bay | null {
  const at = (bay: number) => findBay(state, { strip: MAIN, run: RUN, bay });
  return nightBays(middle).every((bay) => at(bay)) ? at(middle) : null;
}

/** The room that it takes when its middle is `x` along the works, and the strip behind it is at `y`. */
function nightBox(x: number, y: number): Box3 {
  return new Box3(
    new Vector3(x - NIGHT.length / 2, y + NIGHT.roof, NIGHT.z - NIGHT.width / 2),
    new Vector3(x + NIGHT.length / 2, y + NIGHT.rail, NIGHT.z + NIGHT.width / 2),
  );
}

const heightOf = (bay: Bay) => bay.matrix.elements[13]!;
const middleOf = (bay: Bay) => bay.matrix.elements[12]!;

/** The room that it takes where the rules have it hang, or null while there is none. */
export function nightAt(state: ReadonlyState): Box3 | null {
  const bay = state.night === null ? null : nightBay(state, state.night);
  return bay && nightBox(middleOf(bay), heightOf(bay));
}

/** Whether a ray hits it. Nothing in the works stands in front of it, so then it hits nothing else before. */
export function aimsAtNight(state: ReadonlyState, ray: Ray): boolean {
  const room = nightAt(state);
  return room !== null && ray.intersectsBox(room);
}

/** How far to the left of its middle a ray meets it, which is where the hand has hold of it. */
export function gripOn(state: ReadonlyState, ray: Ray): number {
  const bay = state.night === null ? null : nightBay(state, state.night);
  return bay && ray.intersectPlane(facing, hit) ? middleOf(bay) - hit.x : 0;
}

/** The bay that its middle would hang in if a hand that has hold of it at `grip` were where a ray points. Height does not matter: it is on a rail. */
export function nightUnder(state: ReadonlyState, ray: Ray, grip: number): Bay | null {
  if (!ray.intersectPlane(facing, hit)) return null;
  const x = hit.x + grip;
  let best: Bay | null = null;
  for (let bay = 0; findBay(state, { strip: MAIN, run: RUN, bay }); bay++) {
    const middle = nightBay(state, bay);
    if (middle && (!best || Math.abs(middleOf(middle) - x) < Math.abs(middleOf(best) - x))) best = middle;
  }
  return best;
}

/**
 * Puts its model, which stands on its wheels, under the rail, with the strip behind it at `y`. Half a turn about z leaves its
 * windows on the side of the land. `staged` is where a scene has it instead.
 */
export function hangAt(x: number, y: number, staged: Staging['night'], into = new Matrix4()): Matrix4 {
  const { x: aside = 0, y: up = 0, z: forward = 0, turned = 1 } = staged ?? {};
  return into.makeRotationZ(Math.PI * turned)
    .setPosition(x + aside, y + NIGHT.rail - MIDDLE + up, NIGHT.z + forward)
    .multiply(lowered.makeTranslation(0, -MIDDLE, 0));
}
const lowered = new Matrix4();

/** One part of it, for whoever draws. */
export interface NightPart {
  model: string;
  at: Matrix4;
  input: AnimationInput;
  look: InstanceLook;
}

/** Where it is at the moment on screen. It rolls there, and its wheels turn with it. */
export class NightCarriage {
  /** Its middle along the works, and the height of the strip behind it. */
  readonly place = new Vector3();
  /** Where its model is, for whoever sits in it. */
  readonly matrix = new Matrix4();
  #hangs = false;
  #strips: ReadonlyState['strips'] | null = null;
  #rolled = 0;
  /** What its animation goes by: `travel` is what it has rolled, in cells, and `speed` how fast it rolls. */
  readonly input = idleInput();
  readonly #look: InstanceLook = { glow: 1, snow: 0, highlight: 0, seed: 0.5 };
  readonly #parts: readonly NightPart[] = [NIGHT_MODEL, TRUCK, TRUCK].map((model) => ({ model, at: new Matrix4(), input: this.input, look: this.#look }));

  /** What to draw of it: nothing without a model. */
  get parts(): readonly NightPart[] {
    return this.#hangs && hasModel(NIGHT_MODEL) ? this.#parts : [];
  }

  get hangs(): boolean {
    return this.#hangs;
  }

  /** `held` is the bay that a hand has rolled it to, and `now` the moment on screen in ticks. */
  sync(state: ReadonlyState, held: Bay | null, highlight: number, now: number, seconds: number, { night: staged }: Staging): void {
    const loaded = state.strips !== this.#strips;
    this.#strips = state.strips;
    const bay = held ?? (state.night === null ? null : nightBay(state, state.night));
    const was = this.#hangs;
    this.#hangs = bay !== null;
    if (!bay) return;

    const { place } = this;
    const goal = middleOf(bay);
    let step = goal - place.x;
    if (was && !loaded) {
      step *= 1 - Math.exp(-FOLLOW * seconds);
      step = Math.max(-FASTEST * seconds, Math.min(FASTEST * seconds, step));
      this.#rolled += step;
    }
    place.set(place.x + step, heightOf(bay), NIGHT.z);

    this.input.time = now / TICKS_PER_SECOND;
    // Hanging from the rail, the wheels turn the other way from those that stand on one.
    this.input.travel = this.#rolled / CELL_LENGTH;
    this.input.speed = was && !loaded && seconds > 0 ? step / seconds / CELL_LENGTH : 0;
    this.input.amount = 1;
    this.#look.highlight = highlight;
    hangAt(place.x, place.y, staged, this.matrix);
    for (const [i, { at }] of this.#parts.entries()) at.copy(this.matrix).multiply(lowered.makeTranslation([0, -NIGHT.truck, NIGHT.truck][i]!, 0, 0));
  }
}
