/**
 * The carts that fetch what lies in the nets and bring it up to the machines. In the rules this takes no time, so
 * everything here is for show: a cart comes a few seconds late and holds nothing up. If more falls than it can fetch, the
 * rest goes from the nets without it. After a jump in time all carts are at rest, and nothing is owed.
 */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { CART, HOIST_ARM, HOIST_RAIL, UP } from '../models/parts/hoist-measures.ts';
import { getModel, hasModel } from '../models/registry.ts';
import { MAIN, TICKS_PER_SECOND, mainStrip } from '../sim/index.ts';
import type { ReadonlyState, SimEvent, Thing } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import { KINDS } from './arrivals.ts';
import { findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import { InstancePool } from './instance-pool.ts';
import { JUMP } from './motion.ts';
import type { Moment } from './motion.ts';
import { netFloor } from './net-loads.ts';
import type { Lying, Net, NetLoads } from './net-loads.ts';

/** Things in one cart, and how many may wait for the next trip. */
const LOAD = 4;
const MOST_WAITING = 8;
/** Seconds to get going and to stop, and metres per second between, on the rope and on the rail. */
const ROPE = { starts: 0.7, speed: 9.5 }, RAIL = { starts: 0.35, speed: 10 };
/** Seconds in which a thing hops into the cart, and from there into the machine. */
const HOP = 0.55, OUT = 0.6;
/** Seconds between two things, and how long a cart waits for one that is still falling. */
const NEXT = 0.22, PATIENCE = 2.5;
/** Seconds in which an arm comes up behind a machine that is new there, after that has been set down. */
const RISES = { after: 0.9, lasts: 0.6 };
/** Seconds after the splice, until all of the nets hang. */
const NETS_HANG = 4.5;
/** Seconds that a cart waits for a second and a third thing before it goes for one. */
const GATHERS = 1.4;
/** Room that a cart needs on the rail to both sides of its middle. */
const ROOM = CART.long + 0.15;
/** Where things go in a machine: this far over the strip, or under it, and this far behind its middle. */
const INTO = { standing: 1.7, hanging: 1.8, z: -2.4 };
/** An arm this far down is hidden behind its machine. */
const ARM_HIDES = 3.6;
interface Seat {
  /** Along the rail, above the rail, and to the front. */
  at: readonly [x: number, y: number, z: number];
  turn: number;
  lean: number;
}

/** How large things are in the cart, and how four of them sit in it. Nothing may stick out through its side. */
const SEATS: Readonly<Record<Thing, { size: number; seats: readonly Seat[] }>> = {
  // Trunks in the tub, crowns to all sides.
  tree: {
    size: 0.8,
    seats: [
      { at: [-0.18, CART.floor + 0.12, -0.03], turn: 0.5, lean: 0.26 },
      { at: [0.2, CART.floor + 0.12, 0.03], turn: -0.4, lean: -0.32 },
      { at: [-0.04, CART.floor + 0.3, 0.08], turn: 1.4, lean: 0.1 },
      { at: [0.05, CART.floor + 0.5, -0.1], turn: 2.6, lean: -0.5 },
    ],
  },
  // Legs in the tub, two side by side, and two on their backs.
  sheep: {
    size: 0.72,
    seats: [
      { at: [0.02, CART.rim - 0.16, 0.17], turn: 0.08, lean: 0.06 },
      { at: [-0.02, CART.rim - 0.16, -0.17], turn: Math.PI - 0.1, lean: 0 },
      { at: [-0.05, CART.rim + 0.2, 0.14], turn: Math.PI + 0.25, lean: 0.12 },
      { at: [0.06, CART.rim + 0.2, -0.16], turn: 0.2, lean: 0.1 },
    ],
  },
  // One fits under the handle, and the others lie on top of it.
  house: {
    size: 0.5,
    seats: [
      { at: [0, CART.rim - 0.12, 0], turn: 0.06, lean: 0.05 },
      { at: [-0.24, CART.rim + 0.34, 0.08], turn: 0.5, lean: 0.35 },
      { at: [0.26, CART.rim + 0.32, -0.02], turn: -0.4, lean: -0.4 },
      { at: [0.02, CART.rim + 0.72, 0.06], turn: 0.2, lean: 0.16 },
    ],
  },
};

/** What a cart does, one after the other. It may roll and take several times. */
type Leg = 'waits' | 'lower' | 'roll' | 'take' | 'home' | 'lift' | 'empty';

interface Wanted extends Net {
  /** Where on the rail the cart stops for it. */
  x: number;
}

interface Carried extends Lying {
  thing: Thing;
  seat: number;
  /** Seconds since it left the net, and since it left the cart. */
  taken: number;
  given: number | null;
  /** Where it is now. */
  place: Matrix4;
}

interface Hoist {
  bay: Bay;
  /** Where the rope hangs, and the height of the cart's wheels when it is up and when it is on the rail. */
  lane: number;
  up: number;
  rail: number;
  /** Seconds that the arm has been there. */
  age: number;
  leg: Leg;
  /** Seconds since the leg began, how many it takes, and where it began. */
  seconds: number;
  lasts: number;
  fromX: number;
  x: number;
  y: number;
  /** Things that it has been told of, for the next trips. */
  wanted: Wanted[];
  /** Things of this trip that are not in the cart yet, in the order of the way. */
  stops: Wanted[];
  /** The stretch of rail that nobody else may use on this trip. */
  span: readonly [from: number, to: number] | null;
  carried: Carried[];
}

const rope = new Matrix4(), cart = new Matrix4(), seat = new Matrix4(), arm = new Matrix4();
const from = new Vector3(), to = new Vector3(), over = new Vector3(), before = new Vector3();
const size = new Vector3(), other = new Vector3(), start = new Quaternion(), end = new Quaternion(), lean = new Euler();
const ease = (t: number) => MathUtils.smootherstep(t, 0, 1);
/** Seconds for a way of so many metres. */
const lastsFor = ({ starts, speed }: typeof ROPE, way: number) => (Math.abs(way) < 1e-3 ? 0 : starts + Math.abs(way) / speed);
const MAKERS: ReadonlySet<string> = new Set(KINDS.map(({ maker }) => maker));

export class Hoists {
  static readonly isThere = hasModel('hoist');

  readonly #nets: Pick<NetLoads, 'keep' | 'letGo' | 'take'>;
  readonly #parts: Readonly<Record<'arm' | 'rope' | 'cart', InstancePool>>;
  readonly #hoists = new Map<number, Hoist>();
  #strips: ReadonlyState['strips'] | null = null;
  #away = false;
  /** Seconds that all of the nets have been hanging. Below 0 while they fall. */
  #hung = -NETS_HANG;
  readonly #carried: { geometry: BufferGeometry; at: Matrix4 }[] = [];

  constructor(parent: Object3D, nets: Pick<NetLoads, 'keep' | 'letGo' | 'take'>) {
    this.#nets = nets;
    const pool = (name: string): InstancePool => {
      const { geometry, material } = getModel('hoist').parts.find((part) => part.name === name)!;
      const made = new InstancePool(parent, geometry, materialFor(material).surface, false);
      made.name = 'hoist';
      return made;
    };
    this.#parts = { arm: pool('arm'), rope: pool('rope'), cart: pool('cart') };
  }

  /**
   * Call it after the falls and before the nets are drawn, and hand the nets what it returns: the things on their way.
   * `away` is true while a scene has taken the strip elsewhere. Then nothing is drawn, and all of it is at rest afterwards.
   */
  sync(state: ReadonlyState, { now, passed }: Moment, events: readonly SimEvent[], away: boolean): readonly Pick<Lying, 'geometry' | 'at'>[] {
    const jumped = state.strips !== this.#strips || passed > JUMP || this.#away;
    this.#strips = state.strips;
    this.#away = away;
    const open = mainStrip(state).joined && !away;
    const seconds = passed / TICKS_PER_SECOND;
    this.#hung = !open ? -NETS_HANG : jumped ? Infinity : this.#hung + seconds;
    this.#carried.length = 0;
    for (const pool of Object.values(this.#parts)) pool.begin();
    if (jumped || !open) for (const id of this.#hoists.keys()) this.#remove(id);
    if (open) {
      this.#place(state, jumped ? Infinity : Math.min(0, this.#hung));
      if (!jumped) this.#hear(state, events);
      for (const hoist of this.#hoists.values()) {
        this.#move(hoist, now, seconds);
        this.#draw(hoist);
      }
    }
    for (const pool of Object.values(this.#parts)) pool.end();
    return this.#carried;
  }

  /** One for every machine that sets things down. A new one has been there for `age` seconds. */
  #place(state: ReadonlyState, age: number): void {
    const gone = new Set(this.#hoists.keys());
    for (const machine of state.machines) {
      const place = HOIST_ARM[machine.run];
      const bay = machine.strip === MAIN && MAKERS.has(machine.kind) && place ? findBay(state, machine) : null;
      if (!bay || !place) continue;
      gone.delete(machine.id);
      if (this.#hoists.get(machine.id)?.bay === bay) continue;
      this.#remove(machine.id);
      const { elements } = bay.matrix;
      const lane = elements[12]! + place.lane;
      const up = elements[13]! + place.pulley - UP - CART.ring;
      this.#hoists.set(machine.id, {
        bay, lane, up, rail: netFloor(mainStrip(state)) + HOIST_RAIL.top, age,
        leg: 'waits', seconds: 0, lasts: 0, fromX: lane, x: lane, y: up, wanted: [], stops: [], span: null, carried: [],
      });
    }
    for (const id of gone) this.#remove(id);
  }

  #remove(id: number): void {
    const hoist = this.#hoists.get(id);
    if (!hoist) return;
    for (const net of [...hoist.wanted, ...hoist.stops]) this.#nets.letGo(net);
    this.#hoists.delete(id);
  }

  #hear(state: ReadonlyState, events: readonly SimEvent[]): void {
    for (const event of events) {
      if (event.type !== 'thing-hoisted') continue;
      const hoist = this.#hoists.get(event.machineId);
      const net = hoist && findBay(state, { strip: event.strip, run: 'return', bay: event.bay });
      if (!net || hoist.wanted.length === MOST_WAITING) continue;
      this.#nets.keep(event);
      hoist.wanted.push({ ...event, x: net.matrix.elements[12]! });
    }
  }

  #move(hoist: Hoist, now: number, seconds: number): void {
    hoist.age += seconds;
    hoist.seconds += seconds;
    for (const thing of hoist.carried) {
      thing.taken += seconds;
      if (thing.given !== null) thing.given += seconds;
    }
    const done = hoist.lasts === 0 ? 1 : Math.min(1, hoist.seconds / hoist.lasts);
    switch (hoist.leg) {
      case 'waits':
        if (hoist.wanted.length === 0 || hoist.age < RISES.after + RISES.lasts) hoist.seconds = 0;
        else if (hoist.wanted.length >= LOAD || hoist.seconds >= GATHERS) this.#setOut(hoist);
        return;
      case 'lower':
        hoist.y = MathUtils.lerp(hoist.up, hoist.rail, ease(done));
        if (done === 1) this.#goOn(hoist);
        return;
      case 'roll':
      case 'home':
        hoist.x = MathUtils.lerp(hoist.fromX, hoist.leg === 'home' ? hoist.lane : hoist.stops[0]!.x, ease(done));
        if (done < 1) return;
        if (hoist.leg === 'roll') return begin(hoist, 'take', 0);
        hoist.span = null;
        return begin(hoist, 'lift', lastsFor(ROPE, hoist.up - hoist.rail));
      case 'take':
        this.#take(hoist, now);
        return;
      case 'lift':
        hoist.y = MathUtils.lerp(hoist.rail, hoist.up, ease(done));
        if (done === 1) begin(hoist, 'empty', 0);
        return;
      case 'empty':
        for (const [i, thing] of hoist.carried.entries()) if (hoist.seconds >= i * NEXT) thing.given ??= 0;
        hoist.carried = hoist.carried.filter(({ given }) => given === null || given < OUT);
        if (hoist.carried.length === 0) begin(hoist, 'waits', 0);
    }
  }

  /** Goes down for the next things, if the rail is free. */
  #setOut(hoist: Hoist): void {
    const stops = hoist.wanted.slice(0, LOAD).sort((a, b) => a.x - b.x);
    const [least, most] = [stops[0]!.x, stops.at(-1)!.x];
    const span = [Math.min(least, hoist.lane) - ROOM, Math.max(most, hoist.lane) + ROOM] as const;
    for (const { span: taken } of this.#hoists.values()) if (taken && span[0] < taken[1] && span[1] > taken[0]) return;
    // The nearer end first.
    if (Math.abs(most - hoist.lane) < Math.abs(least - hoist.lane)) stops.reverse();
    hoist.wanted.splice(0, stops.length);
    hoist.stops = stops;
    hoist.span = span;
    begin(hoist, 'lower', lastsFor(ROPE, hoist.up - hoist.rail));
  }

  #goOn(hoist: Hoist): void {
    hoist.fromX = hoist.x;
    const [next] = hoist.stops;
    begin(hoist, next ? 'roll' : 'home', lastsFor(RAIL, (next?.x ?? hoist.lane) - hoist.x));
  }

  #take(hoist: Hoist, now: number): void {
    const next = hoist.stops[0]!;
    // One after the other.
    if (hoist.carried.some(({ taken }) => taken < NEXT)) return;
    const thing = this.#nets.take(next, now);
    if (thing) hoist.carried.push({ ...thing, thing: next.thing, seat: hoist.carried.length, taken: 0, given: null, place: new Matrix4() });
    else if (hoist.seconds < PATIENCE) return;
    else this.#nets.letGo(next);
    hoist.stops.shift();
    this.#goOn(hoist);
  }

  #draw(hoist: Hoist): void {
    const { bay, lane, up, rail, age, leg, seconds, x, y, carried } = hoist;
    const there = MathUtils.clamp((age - RISES.after) / RISES.lasts, 0, 1);
    if (there === 0) return;
    const z = bay.matrix.elements[14]! + HOIST_RAIL.z;
    // It comes up from behind its machine.
    const rise = (1 - ease(there)) * -ARM_HIDES;
    const pulley = up + CART.ring + UP + rise;
    this.#parts.arm.add(arm.makeTranslation(lane, pulley, z));
    const onRope = leg !== 'roll' && leg !== 'take' && leg !== 'home';
    this.#parts.rope.add(rope.makeScale(1, pulley - (onRope ? y + rise : rail) - CART.ring, 1).setPosition(lane, pulley, z));
    // It has been standing on wheels, and now it hangs.
    const sway = leg === 'lift' ? 0.09 * Math.exp(-0.9 * seconds) * Math.sin(4.6 * seconds) : 0;
    cart.makeRotationZ(sway).setPosition(x + Math.sin(sway) * CART.ring, y + rise + CART.ring * (1 - Math.cos(sway)), z);
    this.#parts.cart.add(cart);

    for (const thing of carried) {
      const { size: share, seats } = SEATS[thing.thing];
      const sits = seats[thing.seat]!;
      thing.at.decompose(from, start, size);
      seat.compose(to.set(...sits.at), end.setFromEuler(lean.set(0, sits.turn, sits.lean)), other.copy(size).multiplyScalar(share)).premultiply(cart);
      seat.decompose(to, end, other);
      if (thing.given === null) {
        const t = Math.min(1, thing.taken / HOP);
        // Along the net to its wall, and over the rim.
        before.set(MathUtils.lerp(from.x, to.x, 0.6), from.y, z + 0.9);
        over.set(to.x, to.y + 1.4, z + 0.4);
        arc(from, before, over, to, t);
        thing.place.compose(from, start.slerp(end, ease(t)), size.lerp(other, t));
      } else {
        const t = Math.min(1, thing.given / OUT);
        const { elements } = bay.matrix;
        from.copy(to);
        over.set(from.x, from.y + 0.9, z + 0.3);
        to.set(elements[12]!, elements[13]! + (bay.hanging ? -INTO.hanging : INTO.standing), elements[14]! + INTO.z);
        arc(from, over, before.copy(to).setY(to.y + 0.8), to, t);
        thing.place.compose(from, end, other.multiplyScalar(1 - MathUtils.smoothstep(t, 0.6, 1) * 0.999));
      }
      this.#carried.push({ geometry: thing.geometry, at: thing.place });
    }
  }
}

function begin(hoist: Hoist, leg: Leg, lasts: number): void {
  hoist.leg = leg;
  hoist.seconds = 0;
  hoist.lasts = lasts;
}

/** Moves `a` along the curve from it to `d`, which leaves towards `b` and arrives from `c`. */
function arc(a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number): Vector3 {
  const s = 1 - t;
  return a.multiplyScalar(s * s * s).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t * t * t);
}
