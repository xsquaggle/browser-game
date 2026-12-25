import { Euler, Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { FACES } from '../models/parts/cast.ts';
import { CARRIAGE_SIZE, STOREY, windowPlaces } from '../models/parts/train-parts.ts';
import { getModel } from '../models/registry.ts';
import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import type { Mood } from '../techart/moods.ts';
import { Crowd } from './crowd.ts';
import { Feelings } from './feelings.ts';
import type { Occasion, Passenger } from './feelings.ts';
import { lookForModel } from './looks.ts';
import { idleInput } from './motion.ts';
import type { Moment } from './motion.ts';
import { Rig } from './rig.ts';
import { CARRIAGE } from './works.ts';
import type { Works } from './works.ts';

/** From the seat to just above a hat, and how much further that is for the tall one. */
const OVER_HEAD = 1.15;
const TOPPER = 0.25;
/** The two in the middle have the crank between them, and never fall asleep over it. */
const BESIDE_CRANK = [CARRIAGE_SIZE.seat.count / 2 - 1, CARRIAGE_SIZE.seat.count / 2];

const { seat } = CARRIAGE_SIZE;

/** Where the camera is. */
interface Eye { x: number; y: number; z: number }

/** Where each carriage stands, in metres from the first. In the shed they stand on top of each other. */
export type Carriages = readonly { x: number; y: number }[];
export const STACKED: Carriages = [{ x: 0, y: 0 }, { x: 0, y: STOREY }, { x: 0, y: STOREY * 2 }];

/**
 * Whoever looks up at a carriage sees its sills and nobody behind them, so there people sit higher, by as much as the
 * sill hides. From level with them or from above, they would bump the tops of the windows, and sit as they are.
 */
function raised(floor: number, { y, z }: Eye): number {
  const { window: pane, z: middle, width } = CARRIAGE;
  const sill = floor + pane.height - pane.tall / 2;
  const steepness = (sill - y) / Math.max(1, z - (middle + width / 2));
  return Math.max(0, Math.min(0.5, 0.1 + 2.1 * steepness));
}

/** Scratch value: the seat of whoever is being placed. */
const place = new Matrix4();
const angle = new Euler();

/**
 * Everyone in one carriage. They are drawn with arms and hats from any distance: across the shed, what one sees of a
 * mood is just that.
 */
interface Company {
  crowd: Crowd;
  rigs: readonly Rig[];
}

/** The people on the benches of every carriage. Each carriage is one draw call. */
export class Passengers {
  readonly #parent: Object3D;
  readonly #feelings = new Feelings();
  readonly #companies: Company[] = [];
  readonly #input = idleInput();
  /** Where the knob of the lever was when somebody last had a hand on it, and whether somebody has. */
  #knob: { x: number; z: number } | null = null;
  #held = false;

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** The passenger with this hat does something, such as saying a line. */
  act(hat: string, mood: Mood): void {
    this.#feelings.act(hat, mood);
  }

  /** A spot above the head of whoever wears this hat, or null. */
  overHead(hat: string, works: Works, eye: Eye): Vector3 | null {
    const person = this.#feelings.people.find((one) => one.hat === hat);
    if (!person) return null;
    sit(person, works, STACKED[person.floor]!, eye);
    return new Vector3(0, OVER_HEAD + (hat === 'topper' ? TOPPER : 0), 0).applyMatrix4(place);
  }

  /**
   * The two who sit nearest to this place in the world turn their heads to it. Call it while the player has a hand on
   * the lever, with where its knob is, and with null once they let go.
   */
  watch(knob: { x: number; z: number } | null): void {
    this.#held = knob !== null;
    if (knob) this.#knob = { x: knob.x, z: knob.z };
  }

  /** One of the carriages lands on its springs, and every hat in it hops. The first is 0. */
  jolt(carriage: number): void {
    this.#feelings.jolt(carriage);
  }

  /**
   * `travel` is how many cells the strip at the window has moved at the moment on screen, and `eye` where the camera is.
   * When the train leaves, pass works whose carriage and stage have moved with it, and where the other carriages are by then.
   */
  sync(
    state: ReadonlyState, events: readonly SimEvent[], works: Works, moment: Moment, travel: number,
    eye: Eye, carriages: Carriages = STACKED, occasion: Occasion = {},
  ): void {
    this.#feelings.sync(state, events, moment.now, occasion);
    const lever = this.#knob ?? { x: (works.carriage.min.x + works.carriage.max.x) / 2, z: CARRIAGE.crank.z };
    this.#feelings.watch(this.#held ? beside(works, lever.x) : null);
    const input = this.#input;
    input.time = moment.now / TICKS_PER_SECOND;
    input.travel = travel;
    input.speed = state.strips[0]!.moved * TICKS_PER_SECOND;

    for (const { crowd } of this.#companies) crowd.begin();
    // Whoever sits in the first carriage sees nobody in the others.
    const { people } = this.#feelings;
    const entered = distance(works, carriages[0]!, eye) === 0;
    for (let floor = 0; floor * seat.count < people.length; floor++) {
      if (entered && floor > 0) break;
      const company = this.#companyOf(floor);
      for (let i = 0; i < seat.count; i++) {
        const person = people[floor * seat.count + i]!;
        feel(input, person);
        if (occasion.atWindows) {
          leanOut(person, works, carriages[floor]!);
          // They face the other way, so their neighbour is at their other side. Hats go up on the side where nobody is.
          input.side = input.toLever = -person.neighbour;
        } else {
          sit(person, works, carriages[floor]!, eye);
          input.toLever = Math.atan2(lever.x - place.elements[12]!, place.elements[14]! - lever.z);
        }
        const rig = company.rigs[i]!;
        rig.pose(place, input);
        for (const pose of rig.poses) company.crowd.add(pose);
      }
    }
    for (const { crowd } of this.#companies) crowd.end();
  }

  #companyOf(floor: number): Company {
    let company = this.#companies[floor];
    if (!company) {
      const people = this.#feelings.people.slice(floor * seat.count, (floor + 1) * seat.count);
      const looks = people.map(({ hat }) => lookForModel(FACES[hat]));
      const parts = looks.map(({ model }) => getModel(model).parts);
      company = {
        crowd: new Crowd(this.#parent, floor, parts.map((own, i) => ({ pieces: own.map(({ geometry }) => geometry), seed: people[i]!.phase }))),
        rigs: parts.map((own, i) => new Rig(own, getAnimation(looks[i]!.animation!))),
      };
      company.crowd.begin();
      this.#companies[floor] = company;
    }
    return company;
  }
}

function feel(input: AnimationInput, person: Passenger): void {
  input.phase = person.phase;
  input.mood = person.mood;
  input.moodBefore = person.moodBefore;
  input.sinceMood = input.time - person.since;
  input.side = sideOf(person);
}

/** The two seats of the first carriage that a place along it lies between. */
function beside({ carriage: { min, max } }: Works, x: number): [number, number] {
  const seats = (x - (min.x + max.x) / 2) / seat.apart + (seat.count - 1) / 2;
  const left = Math.max(0, Math.min(seat.count - 2, Math.floor(seats)));
  return [left, left + 1];
}

/** Puts `place` on this person's seat, facing the window. */
function sit({ seat: number }: Passenger, works: Works, { x, y }: Carriages[number], eye: Eye): void {
  const { min, max } = works.carriage;
  const floor = works.stage.y + CARRIAGE.floor + y;
  place.makeRotationY(Math.PI / 2).setPosition(
    x + (min.x + max.x) / 2 + (number - (seat.count - 1) / 2) * seat.apart,
    floor + raised(floor, eye) + seat.height,
    CARRIAGE.z + seat.z,
  );
}

/** Puts `place` at an open window on the audience's side, bent over the sill, two to a window as on the bench, and returns it. */
export function leanOut({ seat: number, phase, waves }: Passenger, works: Works, { x, y }: Carriages[number]): Matrix4 {
  const { min, max } = works.carriage;
  const { height, tall } = CARRIAGE_SIZE.window;
  const side = number % 2 ? 1 : -1;
  // Whoever stands at a window frame that no handkerchief flies over leans past it, with head and hat in front.
  const past = !waves && (side > 0 || number === 0);
  const [aside, out, bend] = waves ? [0.52, 0.34, 0.62] : past ? [0.6, 0.2, 0.8] : [0.42, 0.38, 0.5 + 0.3 * phase];
  angle.set(past ? side * -0.14 : 0, -Math.PI / 2 + side * 0.15, -bend, 'YXZ');
  return place.makeRotationFromEuler(angle).setPosition(
    x + (min.x + max.x) / 2 + windowPlaces[Math.floor(number / 2)]! + side * aside,
    works.stage.y + CARRIAGE.floor + y + height - tall / 2 - 0.18 + 0.3 * (bend - 0.35),
    CARRIAGE.z + CARRIAGE_SIZE.width / 2 - out,
  );
}

/** What this person's mood is about: the crank, a neighbour, or somebody's shoulder. */
function sideOf({ mood, floor, seat: number, neighbour }: Passenger): number {
  if (mood === 'waiting' && floor === 0) return number < seat.count / 2 ? 1 : -1;
  if (mood === 'asleep' && floor === 0 && BESIDE_CRANK.includes(number)) return -neighbour;
  return neighbour;
}

/** From the eye to a carriage, in metres. 0 inside it. */
function distance({ carriage: { min, max } }: Works, { x: along, y: up }: Carriages[number], { x, y, z }: Eye): number {
  return Math.hypot(
    Math.max(min.x + along - x, 0, x - max.x - along),
    Math.max(min.y + up - y, 0, y - max.y - up),
    Math.max(min.z - z, 0, z - max.z),
  );
}
