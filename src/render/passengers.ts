import { Matrix4 } from 'three';
import type { Object3D } from 'three';
import { FACES } from '../models/parts/cast.ts';
import type { Hat } from '../models/parts/hats.ts';
import { CARRIAGE_SIZE, STOREY } from '../models/parts/train-parts.ts';
import { getModel } from '../models/registry.ts';
import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import type { Mood } from '../techart/moods.ts';
import { Crowd } from './crowd.ts';
import { Feelings } from './feelings.ts';
import type { Passenger } from './feelings.ts';
import { lookForModel } from './looks.ts';
import { idleInput } from './motion.ts';
import type { Moment } from './motion.ts';
import { Rig } from './rig.ts';
import { CARRIAGE } from './works.ts';
import type { Works } from './works.ts';

/** From this far away, in metres from their carriage, people are drawn in one simple piece. */
const NEAR = 9;
/** The two in the middle have the crank between them, and never fall asleep over it. */
const BESIDE_CRANK = [CARRIAGE_SIZE.seat.count / 2 - 1, CARRIAGE_SIZE.seat.count / 2];

const { seat } = CARRIAGE_SIZE;

/** Where each carriage stands, in metres from the first. In the shed they stand on top of each other. */
export type Carriages = readonly { x: number; y: number }[];
export const STACKED: Carriages = [{ x: 0, y: 0 }, { x: 0, y: STOREY }, { x: 0, y: STOREY * 2 }];

/** From the shed one looks up at the storeys, where the sills would hide everybody. The higher up they are, the higher they sit. */
const raised = (y: number): number => Math.min(y * 0.1, 0.32 + (y - STOREY) * 0.05);

/** Scratch value: the seat of whoever is being placed. */
const place = new Matrix4();

/** Everyone in one carriage, either with every finger or as seen from across the shed. */
interface Company {
  crowd: Crowd;
  rigs: readonly Rig[];
}

/** The people on the benches of every carriage. Each carriage is one draw call. */
export class Passengers {
  readonly #parent: Object3D;
  readonly #feelings = new Feelings();
  readonly #companies = new Map<number, Company>();
  readonly #input = idleInput();

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** The passenger with this hat does something, such as saying a line. */
  act(hat: string, mood: Mood): void {
    this.#feelings.act(hat, mood);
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
    eye: { x: number; y: number; z: number }, carriages: Carriages = STACKED, ridingOn = false,
  ): void {
    this.#feelings.sync(state, events, moment.now, ridingOn);
    const input = this.#input;
    input.time = moment.now / TICKS_PER_SECOND;
    input.travel = travel;
    input.speed = state.strips[0]!.moved * TICKS_PER_SECOND;

    for (const { crowd } of this.#companies.values()) crowd.begin();
    // Whoever sits in the first carriage sees nobody in the others.
    const entered = distance(works, carriages[0]!, eye) === 0;
    const { people } = this.#feelings;
    for (let floor = 0; floor * seat.count < people.length; floor++) {
      if (entered && floor > 0) break;
      const company = this.#companyOf(floor, distance(works, carriages[floor]!, eye) < NEAR);
      for (let i = 0; i < seat.count; i++) {
        const person = people[floor * seat.count + i]!;
        feel(input, person);
        sit(person, works, carriages[floor]!);
        const rig = company.rigs[i]!;
        rig.pose(place, input);
        for (const pose of rig.poses) company.crowd.add(pose);
      }
    }
    for (const { crowd } of this.#companies.values()) crowd.end();
  }

  #companyOf(floor: number, near: boolean): Company {
    const row = floor * 2 + (near ? 0 : 1);
    let company = this.#companies.get(row);
    if (!company) {
      const people = this.#feelings.people.slice(floor * seat.count, (floor + 1) * seat.count);
      const bodies = people.map(({ hat }) => (near ? inPieces(hat) : inOne(hat)));
      company = {
        crowd: new Crowd(this.#parent, row, bodies.map(({ pieces }, i) => ({ pieces, seed: people[i]!.phase }))),
        rigs: bodies.map(({ rig }) => rig),
      };
      company.crowd.begin();
      this.#companies.set(row, company);
    }
    return company;
  }
}

function inPieces(hat: Hat) {
  const { model, animation } = lookForModel(FACES[hat]);
  const { parts } = getModel(model);
  return { pieces: parts.map(({ geometry }) => geometry), rig: new Rig(parts, getAnimation(animation!)) };
}

/** From afar they still lean, hop and nod off, but all in one piece. */
function inOne(hat: Hat) {
  const model = getModel(FACES[hat]);
  if (model.class !== 'fixture' || !model.far) throw new Error(`Passenger "${hat}" has no far shape`);
  // Everyone does so alike, as far as one can tell from across the shed.
  const { body } = getAnimation('passenger');
  return { pieces: [model.far], rig: new Rig([{ name: 'body', geometry: model.far, material: 'solid' }], { body: body! }) };
}

function feel(input: AnimationInput, person: Passenger): void {
  input.phase = person.phase;
  input.mood = person.mood;
  input.moodBefore = person.moodBefore;
  input.sinceMood = input.time - person.since;
  input.side = sideOf(person);
}

/** Puts `place` on this person's seat, facing the window. */
function sit({ seat: number }: Passenger, works: Works, { x, y }: Carriages[number]): void {
  const { min, max } = works.carriage;
  place.makeRotationY(Math.PI / 2).setPosition(
    x + (min.x + max.x) / 2 + (number - (seat.count - 1) / 2) * seat.apart,
    works.stage.y + CARRIAGE.floor + y + raised(y) + seat.height,
    CARRIAGE.z + seat.z,
  );
}

/** What this person's mood is about: the crank, a neighbour, or somebody's shoulder. */
function sideOf({ mood, floor, seat: number, neighbour }: Passenger): number {
  if (mood === 'waiting' && floor === 0) return number < seat.count / 2 ? 1 : -1;
  if (mood === 'asleep' && floor === 0 && BESIDE_CRANK.includes(number)) return -neighbour;
  return neighbour;
}

/** From the eye to a carriage, in metres. 0 inside it. */
function distance({ carriage: { min, max } }: Works, { x: along, y: up }: Carriages[number], { x, y, z }: { x: number; y: number; z: number }): number {
  return Math.hypot(
    Math.max(min.x + along - x, 0, x - max.x - along),
    Math.max(min.y + up - y, 0, y - max.y - up),
    Math.max(min.z - z, 0, z - max.z),
  );
}
