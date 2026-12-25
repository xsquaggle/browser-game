/**
 * Fares, snow and the splice: tells the effects in src/techart/effects/ when and where. Things that
 * fall off the land are in falls.ts.
 */
import { Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { TILL } from '../models/parts/train-parts.ts';
import { MAIN, TICKS_PER_SECOND, cellCount, mainStrip } from '../sim/index.ts';
import type { ReadonlyState, SectionSeen, SimEvent } from '../sim/index.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { Effects, MOST_COINS, coinLands } from '../techart/effects/index.ts';
import type { SnowSource } from '../techart/effects/index.ts';
import { JUMP, travelOf } from './motion.ts';
import type { Moment } from './motion.ts';
import { frameAt, frameOn, pointOn } from './route.ts';
import type { Staging } from './staging.ts';
import { CARRIAGE, worksOf } from './works.ts';

/** The machine that lets it snow. */
const SNOWS = 'weather-loft';
/** Cells after a stroke for which snow goes on falling, and seconds in which it starts and stops. */
const LINGERS = 1.2;
const SNOW_EASE = 0.25;
/** Seconds for which the till lights up when a coin drops into it. */
const COIN_SHINES = 0.25;

const from = new Vector3(), to = new Vector3();

export class Happenings {
  readonly #effects = new Effects();
  /** The machines that let it snow, by id. */
  readonly #snow = new Map<number, SnowSource>();
  readonly #seam = new Matrix4();
  /** When the coins that are in the air drop into the till, in seconds. */
  #landings: number[] = [];
  #strips: ReadonlyState['strips'] | null = null;

  constructor(parent: Object3D) {
    parent.add(this.#effects.group);
  }

  /** What shows the things that come off the land. */
  get falling(): Effects['falling'] {
    return this.#effects.falling;
  }

  /**
   * Call it before anything else of the frame is brought up to date, because a loaded game clears
   * the air.
   */
  begin(state: ReadonlyState): void {
    if (state.strips === this.#strips) return;
    this.#strips = state.strips;
    this.#effects.clear();
    this.#snow.clear();
    this.#landings = [];
    if (mainStrip(state).joined) this.#effects.splice.close(this.#seam, -Infinity);
  }

  /** 1 at the moment when a coin drops into the till, and 0 when its light has gone out. */
  coinAt(now: number): number {
    const seconds = now / TICKS_PER_SECOND;
    this.#landings = this.#landings.filter((at) => seconds - at < COIN_SHINES);
    return Math.max(0, ...this.#landings.map((at) => (seconds < at ? 0 : 1 - (seconds - at) / COIN_SHINES)));
  }

  /** Call it for every machine that stands, on every frame. */
  noticeMachine(id: number, kind: string, place: Matrix4, { striking, cellsSinceStrike }: AnimationInput, seconds: number): void {
    if (kind !== SNOWS) return;
    let source = this.#snow.get(id);
    if (!source) this.#snow.set(id, (source = { place: new Matrix4(), amount: 0 }));
    source.place.copy(place);
    const goal = striking || cellsSinceStrike < LINGERS ? 1 : 0;
    source.amount += (goal - source.amount) * (1 - Math.exp(-seconds / SNOW_EASE));
  }

  /** Call it last. */
  end(state: ReadonlyState, alpha: number, { now, passed }: Moment, events: readonly SimEvent[], { routes, outside, splice }: Staging): void {
    const seconds = now / TICKS_PER_SECOND;
    const main = mainStrip(state);
    for (const event of events) {
      if (event.type === 'spliced') this.#effects.splice.close(this.#seam, passed > JUMP ? -Infinity : seconds);
      if (event.type === 'section-seen' && passed <= JUMP) this.#pay(state, event, seconds);
    }
    if (splice?.met === null) this.#effects.splice.clear();
    else if (splice) this.#effects.splice.close(this.#seam, splice.met / TICKS_PER_SECOND);
    // The seam is the edge that lay at the start of the strip when it was closed.
    if (main.joined || splice) {
      const cells = cellCount(main);
      const place = (travelOf(main, alpha) - state.splicedAt) % cells;
      const route = routes?.[0];
      if (route) frameOn(route.points, pointOn(route, place, cells), main.path.z, this.#seam);
      else frameAt(main.path, place, this.#seam);
    }

    for (const id of this.#snow.keys()) if (!state.machines.some((machine) => machine.id === id)) this.#snow.delete(id);
    this.#effects.update(seconds, outside ? [] : [...this.#snow.values()].filter(({ amount }) => amount > 0.01));
  }

  /** One coin for each that a single passenger pays, so a rich section is seen to be rich. */
  #pay(state: ReadonlyState, { strip, paid, because }: SectionSeen, at: number): void {
    if (strip !== MAIN || paid <= 0) return;
    const { min, max } = worksOf(state).carriage;
    const coins = because === 'first' ? MOST_COINS : Math.max(1, Math.min(MOST_COINS, Math.round(mainStrip(state).fare)));
    from.set((min.x + max.x) / 2, min.y + CARRIAGE.window.height, max.z);
    to.set((min.x + max.x) / 2 + TILL.x, min.y + TILL.y, CARRIAGE.z + TILL.z);
    this.#effects.fares.add({ from, spread: CARRIAGE.length * 0.4, to, coins, at });
    for (let coin = 0; coin < coins; coin++) this.#landings.push(at + coinLands(coin));
  }
}
