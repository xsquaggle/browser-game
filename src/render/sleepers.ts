/**
 * The passengers of the night carriage. What they feel follows from the land that has just gone past them: land they do not
 * know yet lifts their heads and sets their caps swinging, and land they know sends them back to sleep. So a swinging row means money.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { BERTH, NIGHT_COACH, NIGHT_FLOOR, PLACES } from '../models/parts/night-measures.ts';
import type { Place } from '../models/parts/night-measures.ts';
import { getModel } from '../models/registry.ts';
import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { NightSeen, ReadonlyState, SimEvent } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import { MOODS } from '../techart/moods.ts';
import type { Mood } from '../techart/moods.ts';
import { Crowd } from './crowd.ts';
import { lookForModel } from './looks.ts';
import { idleInput } from './motion.ts';
import type { Moment } from './motion.ts';
import type { NightCarriage } from './night.ts';
import { Pendulum } from './pendulum.ts';
import { Rig } from './rig.ts';

/** The crowds of the day train have the rows before this one. */
const ROW = 3;
const GOLDEN = 0.618033988749895;

/** Metres from the seat to where a cap hangs from, and how long each half of a cap is. The long one swings more slowly. */
const HEAD = 1.0;
const CAP = 0.2;
const LONG_CAP = 0.85;
/** Of its speed, a cap keeps so much for a second. */
const KEEPS = { short: 0.3, long: 0.45 } as const;
/** How hard new land rocks them, in metres per second squared, and how fast that comes and goes. */
const ROCKS = 1.5;
const STIRS = 1.6;
/** Even on known land a train sways a little. */
const SWAYS = 0.06;
/** Sections in a row that they knew, until the first is asleep. The others follow one by one. */
const PATIENCE = 2;

interface Sleeper {
  readonly place: Place;
  readonly rig: Rig;
  readonly cap: Pendulum;
  /** Swings per second of a cap this long. */
  readonly hertz: number;
  readonly phase: number;
  mood: Mood;
  before: Mood;
  since: number;
  next: { mood: Mood; at: number } | null;
}

/** Puts `into` where this person sits, in a carriage that stands on its wheels. They look at the land, which is towards -z. */
export function seatOf({ x, lean, out }: Place, into: Matrix4): Matrix4 {
  const back = NIGHT_COACH.width / 2;
  // Whoever leans out is turned round, bent over the sill.
  return out
    ? into.makeRotationFromEuler(angle.set(0, -Math.PI / 2 - 0.1, -0.62, 'YXZ')).setPosition(x, NIGHT_FLOOR + BERTH + 0.31, back - 0.17)
    : into.makeRotationFromEuler(angle.set(0, Math.PI / 2, 0, 'YXZ')).multiply(tilt.makeRotationX(lean)).setPosition(x, NIGHT_FLOOR + BERTH, back - 0.53);
}

/** The arm that they point with. Those at the ends point away from the wall. */
export const sideOf = (phase: number): 1 | -1 => (phase > 0.5 ? -1 : 1);
export const phaseOf = (seat: number): number => ((seat + 1) * GOLDEN) % 1;

const angle = new Euler();
const tilt = new Matrix4();
const seat = new Matrix4();
const world = new Matrix4();
const point = new Vector3();
const down = new Vector3();
const upright = new Quaternion();

export class Sleepers {
  readonly #parent: Object3D;
  readonly #input = { ...idleInput(), hangs: new Vector3(), trails: new Vector3() };
  #people: Sleeper[] = [];
  #crowd: Crowd | null = null;
  #strips: ReadonlyState['strips'] | null = null;
  /** Sections in a row that they knew. */
  #dull = 0;
  /** 1 while new land goes past, and then less and less. */
  #stirred = 0;
  #now = 0;

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** Whether this voice is one of theirs. If so, whoever has it does something, such as saying a line. */
  act(hat: string, mood: Mood): boolean {
    const person = this.#people.find(({ place }) => place.hat === hat);
    if (person) this.#begin(person, mood);
    return person !== undefined;
  }

  /** A spot beside the head of whoever has this voice, or null. */
  overHead(hat: string, night: NightCarriage): Vector3 | null {
    const place = night.hangs && PLACES.find((one) => one.hat === hat);
    return place ? new Vector3(0, HEAD + 0.15, 0).applyMatrix4(seatOf(place, seat)).applyMatrix4(night.matrix) : null;
  }

  /** The carriage has come to rest on its rail, and everybody in it hops. */
  jolt(): void {
    for (const person of this.#people) this.#begin(person, 'hop');
  }

  /** How far each cap is off the plumb line at its tip, in radians. */
  swings(): number[] {
    return this.#people.map(({ cap }) => Math.acos(Math.min(1, -cap.trails(down).y)));
  }

  /** Call once per frame, after the carriage has moved. */
  sync(state: ReadonlyState, events: readonly SimEvent[], night: NightCarriage, moment: Moment, seconds: number): void {
    this.#now = moment.now / TICKS_PER_SECOND;
    if (state.strips !== this.#strips) {
      this.#strips = state.strips;
      this.#dull = this.#stirred = 0;
      for (const person of this.#people) {
        person.cap.rest();
        person.mood = person.before = 'looking';
        person.since = -1e6;
        person.next = null;
      }
    }
    if (!night.hangs) {
      this.#crowd?.begin();
      this.#crowd?.end();
      return;
    }
    const crowd = (this.#crowd ??= this.#board());
    for (const event of events) if (event.type === 'night-seen') this.#see(event);
    const wanted = this.#dull === 0 ? 1 : 0;
    this.#stirred += (wanted - this.#stirred) * (1 - Math.exp(-STIRS * Math.min(seconds, 1)));

    const input = this.#input;
    input.time = this.#now;
    crowd.begin();
    for (const person of this.#people) {
      this.#update(person);
      world.multiplyMatrices(night.matrix, seatOf(person.place, seat));
      const { cap, hertz, phase } = person;
      const push = (SWAYS + ROCKS * this.#stirred * (person.mood === 'asleep' ? 0 : 1)) * Math.sin((this.#now * hertz + phase) * Math.PI * 2);
      cap.sync(point.set(0, HEAD, 0).applyMatrix4(world), seconds, push);
      upright.setFromRotationMatrix(world).invert();
      (input.hangs as Vector3).copy(cap.hangs(down).applyQuaternion(upright));
      (input.trails as Vector3).copy(cap.trails(down).applyQuaternion(upright));
      input.phase = phase;
      input.side = sideOf(phase);
      input.mood = person.mood;
      input.moodBefore = person.before;
      input.sinceMood = this.#now - person.since;
      person.rig.pose(world, input);
      for (const pose of person.rig.poses) crowd.add(pose);
    }
    crowd.end();
  }

  #board(): Crowd {
    const looks = PLACES.map(({ model }) => lookForModel(model));
    const parts = looks.map(({ model }) => getModel(model).parts);
    this.#people = PLACES.map((place, i) => {
      const length = place.out ? LONG_CAP : CAP;
      return {
        place, rig: new Rig(parts[i]!, getAnimation(looks[i]!.animation!)),
        cap: new Pendulum(length, place.out ? KEEPS.long : KEEPS.short),
        // Of two weights on one string, the slow way to swing.
        hertz: (0.765 * Math.sqrt(9.8 / length)) / (Math.PI * 2),
        phase: phaseOf(i), mood: 'looking' as Mood, before: 'looking' as Mood, since: -1e6, next: null,
      };
    });
    return new Crowd(this.#parent, ROW, parts.map((own, i) => ({ pieces: own.map(({ geometry }) => geometry), seed: this.#people[i]!.phase })));
  }

  #see({ because, paid }: NightSeen): void {
    this.#dull = because === 'fresh' ? 0 : this.#dull + 1;
    if (this.#dull > 0) return;
    for (const person of this.#people) {
      // It wakes everybody, and those who like what they paid for show it. One after another, from the tail on.
      const late = 0.1 + person.phase * 0.7;
      if (person.mood === 'asleep') person.next = { mood: 'startled', at: this.#now + late };
      else if (paid > 0 && !person.next && MOODS[person.mood] === Infinity && person.phase < 0.4) person.next = { mood: 'delight', at: this.#now + late };
    }
  }

  #update(person: Sleeper): void {
    if (person.next && this.#now >= person.next.at) return this.#begin(person, person.next.mood);
    const lasting: Mood = this.#dull <= PATIENCE + person.phase * 4 ? (this.#dull > 1 ? 'bored' : 'looking') : 'asleep';
    const shown = this.#now - person.since;
    if (!person.next && person.mood !== lasting && shown >= Math.min(MOODS[person.mood], 1.2 + person.phase * 1.5)) this.#begin(person, lasting);
  }

  #begin(person: Sleeper, mood: Mood): void {
    person.before = person.mood;
    person.mood = mood;
    person.since = this.#now;
    person.next = null;
  }
}
