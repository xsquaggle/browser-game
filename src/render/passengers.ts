import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { FACES } from '../models/parts/cast.ts';
import type { Hat } from '../models/parts/hats.ts';
import { CARRIAGE_SIZE, STOREY } from '../models/parts/train-parts.ts';
import { getModel } from '../models/registry.ts';
import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { PartPose } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import type { Mood } from '../techart/moods.ts';
import { Feelings } from './feelings.ts';
import type { Passenger } from './feelings.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { lookForModel } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { idleInput } from './motion.ts';
import type { Moment } from './motion.ts';
import { CARRIAGE } from './works.ts';
import type { Works } from './works.ts';

/** From this far away, in metres from their carriage, people are drawn in one simple piece. */
const NEAR = 9;
/** The two in the middle have the crank between them, and never fall asleep over it. */
const BESIDE_CRANK = [CARRIAGE_SIZE.seat.count / 2 - 1, CARRIAGE_SIZE.seat.count / 2];

const { seat } = CARRIAGE_SIZE;
/** From the shed one looks up at the storeys, where the sills would hide everybody. So they sit higher there. */
const RAISED = [0, 0.35, 0.5];
/** Everyone leans and hops alike, as far as one can tell from across the shed. */
const FROM_AFAR = getAnimation('passenger');

// Scratch values. Nothing below allocates per person.
const place = new Matrix4();
const local = new Matrix4();
const turn = new Quaternion();
const pose: PartPose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3() };
const look: InstanceLook = { ...PLAIN_LOOK };

/** The people on the benches of every carriage. */
export class Passengers {
  readonly #parent: Object3D;
  readonly #feelings = new Feelings();
  readonly #near = new Map<Hat, ModelBatch>();
  readonly #far = new Map<Hat, InstancePool>();
  readonly #input = idleInput();

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** The passenger with this hat does something, such as saying a line. */
  act(hat: string, mood: Mood): void {
    this.#feelings.act(hat, mood);
  }

  /** `travel` is how many cells the strip at the window has moved at the moment on screen, and `eye` where the camera is. */
  sync(state: ReadonlyState, events: readonly SimEvent[], works: Works, moment: Moment, travel: number, eye: { x: number; y: number; z: number }): void {
    this.#feelings.sync(state, events, moment.now);
    const input = this.#input;
    input.time = moment.now / TICKS_PER_SECOND;
    input.travel = travel;
    input.speed = state.strips[0]!.moved * TICKS_PER_SECOND;

    for (const batch of this.#near.values()) batch.begin();
    for (const pool of this.#far.values()) pool.begin();
    const entered = distance(works, 0, eye) === 0;
    for (const person of this.#feelings.people) {
      const { floor, phase } = person;
      input.phase = look.seed = phase;
      input.mood = person.mood;
      input.moodBefore = person.moodBefore;
      input.sinceMood = input.time - person.since;
      input.side = sideOf(person);
      sit(person, works);
      // Whoever sits in a carriage sees nothing of the storeys above.
      if (entered ? floor === 0 : distance(works, floor, eye) < NEAR) this.#nearOf(person.hat).add(place, input, look);
      else this.#addFar(person.hat);
    }
    for (const batch of this.#near.values()) batch.end();
    for (const pool of this.#far.values()) pool.end();
  }

  #nearOf(hat: Hat): ModelBatch {
    let batch = this.#near.get(hat);
    if (!batch) {
      const { model, animation } = lookForModel(FACES[hat]);
      batch = new ModelBatch(this.#parent, model, getAnimation(animation!));
      batch.begin();
      this.#near.set(hat, batch);
    }
    return batch;
  }

  /** From afar they still lean, hop and nod off, but all in one piece. */
  #addFar(hat: Hat): void {
    let pool = this.#far.get(hat);
    if (!pool) {
      const model = getModel(FACES[hat]);
      if (model.class !== 'fixture' || !model.far) throw new Error(`Passenger "${hat}" has no far shape`);
      pool = new InstancePool(this.#parent, model.far, materialFor('solid').surface, false);
      pool.begin();
      this.#far.set(hat, pool);
    }
    pose.position.set(0, 0, 0);
    pose.rotation.set(0, 0, 0);
    pose.scale.set(1, 1, 1);
    FROM_AFAR['body']!(pose, this.#input);
    pool.add(place.multiply(local.compose(pose.position, turn.setFromEuler(pose.rotation), pose.scale)), look);
  }
}

/** Puts `place` on this person's seat, facing the window. */
function sit({ floor, seat: number }: Passenger, works: Works): void {
  const { min, max } = works.carriage;
  place.makeRotationY(Math.PI / 2).setPosition(
    (min.x + max.x) / 2 + (number - (seat.count - 1) / 2) * seat.apart,
    works.stage.y + CARRIAGE.floor + floor * STOREY + RAISED[floor]! + seat.height,
    CARRIAGE.z + seat.z,
  );
}

/** What this person's mood is about: the crank, a neighbour, or somebody's shoulder. */
function sideOf({ mood, floor, seat: number, neighbour }: Passenger): number {
  if (mood === 'waiting' && floor === 0) return number < seat.count / 2 ? 1 : -1;
  if (mood === 'asleep' && floor === 0 && BESIDE_CRANK.includes(number)) return -neighbour;
  return neighbour;
}

/** From the eye to a storey, in metres. 0 inside it. */
function distance({ carriage: { min, max } }: Works, floor: number, { x, y, z }: { x: number; y: number; z: number }): number {
  const up = floor * STOREY;
  return Math.hypot(
    Math.max(min.x - x, 0, x - max.x),
    Math.max(min.y + up - y, 0, y - max.y - up),
    Math.max(min.z - z, 0, z - max.z),
  );
}
