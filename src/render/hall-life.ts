import type { Object3D } from 'three';
import { hasModel, getModel } from '../models/registry.ts';
import { LET_DOWN } from '../models/parts/sky.ts';
import { TICKS_PER_SECOND, mainStrip } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { LetDown } from '../techart/effects/let-down.ts';
import type { LetDownParts } from '../techart/effects/let-down.ts';
import { setSway } from '../techart/style/sway.ts';
import { JUMP } from './motion.ts';
import type { Moment } from './motion.ts';
import { NO_STAGING } from './staging.ts';
import type { Staging } from './staging.ts';
import type { Works } from './works.ts';

/** Cells per second at which the hall shakes its hardest. Half of that shakes it more than half as much. */
const HARDEST = 5;
/** A frame that took longer than this was a pause, and nothing swings on through it. */
const LONGEST_FRAME = 0.25;
/**
 * The shaking has to go through the building before anything swings, so it comes late and stays late:
 * it passes through two stages, each of which takes this many seconds to follow.
 */
const RISES = 1.4;
const SETTLES = 4.5;

/** The skies that are let down in front of the morning, in their order. */
const LATER_SKIES = ['sky-cloth-noon', 'sky-cloth-evening'] as const;
/** The fixture they hang in front of. A scene that hides it hides them. */
const FIRST_SKY = 'sky-cloth';
/** Seconds that a cloth takes to come down, and how long the hall waits before it lets one go. */
const COMES_DOWN = 7;
const WAITS = 3;
/**
 * Its sandbags set out when the cloth is nearly half-way, and are home this much later than the cloth, counted
 * in the time that it takes. So they come up over its edge as it lands, where they can be seen.
 */
const BAGS = { from: 0.45, to: 1.2 } as const;
/**
 * A cloth on ropes does not stop like a blind: it runs this far past its place, in shares of its way, and is pulled
 * back while its sandbags come home. It is lowest at this moment, counted like BAGS.
 */
const DIPS = 0.2 / LET_DOWN.flown;
const LOWEST = 1.06;
/** So many times faster if the player takes a seat meanwhile: from there, the edge of a cloth must never show. */
const HURRIES = 8;

/** Let go gently and braked at the end, from 0 to 1. */
function eased(share: number): number {
  const t = Math.max(0, Math.min(1, share));
  return t * t * (3 - 2 * t);
}

/** How far down a cloth hangs at a moment of its way: 1 is its place, and for a breath it hangs lower. */
function hangs(share: number): number {
  if (share <= LOWEST) return (1 + DIPS) * eased(share / LOWEST);
  return 1 + DIPS * (1 - eased((share - LOWEST) / (BAGS.to - LOWEST)));
}

/**
 * When the later skies come down. Noon is due once the Undercroft is open and evening once the strip is joined,
 * one after the other. A cloth sets out only while the player is in the shed and no scene is on.
 */
export class Skies {
  /** How far each has come in time: 1 when the cloth is down, BAGS.to when it hangs still and its sandbags are home. */
  readonly #time: number[] = LATER_SKIES.map(() => 0);
  readonly #down: number[] = LATER_SKIES.map(() => 0);
  readonly #up: number[] = LATER_SKIES.map(() => 0);
  #waited = 0;

  /** How far down each cloth hangs, from 0 to 1, and a little over 1 while it settles. */
  get down(): readonly number[] {
    return this.#down;
  }

  /** How far up its sandbags are, 0 to 1. */
  get up(): readonly number[] {
    return this.#up;
  }

  /** `due` is how many of them the game calls for. `inside` is 1 in the carriage, `staged` true during a scene. */
  step(due: number, seconds: number, { inside = 0, staged = false, loaded = false } = {}): void {
    const time = this.#time;
    for (const i of time.keys()) {
      // A loaded game shows what hangs by then. A new run starts in the morning again.
      if (loaded) time[i] = i < due ? BAGS.to : 0;
      else if (i >= due) time[i] = 0;
    }
    const next = time.findIndex((share) => share < BAGS.to);
    if (next >= 0 && next < due && !loaded) {
      const step = seconds / COMES_DOWN;
      if (time[next]! > 0) time[next] = Math.min(BAGS.to, time[next]! + step * (inside > 0 ? HURRIES : 1));
      else if (inside > 0 || staged) this.#waited = 0;
      else if ((this.#waited += seconds) >= WAITS) time[next] = step;
      if (time[next]! >= BAGS.to) this.#waited = 0;
    } else {
      this.#waited = 0;
    }
    for (const [i, share] of time.entries()) {
      this.#down[i] = hangs(share);
      this.#up[i] = eased((share - BAGS.from) / (BAGS.to - BAGS.from));
    }
  }
}

/** The parts of a later sky, by name. */
function partsOf(id: string): LetDownParts {
  const part = (name: string) => getModel(id).parts.find((one) => one.name === name)!.geometry;
  return { cloth: part('cloth'), hauling: part('hauling'), weights: part('weights') };
}

/**
 * What goes on in the hall besides the works. It shakes a little while the belt runs, and whatever hangs in it
 * swings: the lamps over the machines and the sandbags that balance the sky. Models say what hangs, with `hung()`.
 * And the sky changes with the day: a new cloth is let down in front of the old one.
 */
export class HallLife {
  /** How hard the building shakes, and how hard that has reached what hangs in it. */
  #building = 0;
  #shake = 0;
  #seconds = 0;
  #strip: unknown = null;
  readonly skies = new Skies();
  readonly #cloths: LetDown | null;

  /** Without a parent it draws nothing, and only says how hard things swing. */
  constructor(parent?: Object3D) {
    this.#cloths = parent && LATER_SKIES.every(hasModel) ? new LetDown(LATER_SKIES.map(partsOf), LET_DOWN) : null;
    if (this.#cloths) parent!.add(this.#cloths.group);
  }

  /** How hard everything swings now, 0 to a little over 1. */
  get shake(): number {
    return this.#shake;
  }

  /**
   * Call it on every frame, with the real seconds since the last one. `inside` is 1 while the camera is in the
   * carriage. `staging` is what a scene wants to look different, and `state` what is drawn: during a scene that
   * may be a state of the scene's own, and `real` is the game's.
   */
  sync(state: ReadonlyState, works: Works, { passed: ticks }: Moment, seconds: number, inside = 0, staging: Staging = NO_STAGING, real: ReadonlyState = state): void {
    const strip = mainStrip(state);
    const wanted = Math.min(1.2, Math.sqrt((strip.moved * TICKS_PER_SECOND) / HARDEST));
    // A loaded save is another object, and time may jump. Whoever opens the game finds it as it would be after a
    // while. A scene that begins or ends is neither: what it stops settles, and what it has changed comes after it.
    const game = mainStrip(real);
    const loaded = game !== this.#strip || ticks > JUMP;
    if (loaded) {
      this.#building = this.#shake = wanted;
      this.#strip = game;
    }
    const passed = Math.min(seconds, LONGEST_FRAME);
    this.#building = towards(this.#building, wanted, passed);
    this.#shake = towards(this.#shake, this.#building, passed);
    this.#seconds += passed;
    setSway(this.#shake, this.#seconds);

    this.skies.step(strip.joined ? 2 : works.shut ? 0 : 1, passed, { inside, staged: staging !== NO_STAGING, loaded });
    if (!this.#cloths) return;
    const { group } = this.#cloths;
    group.visible = !staging.outside && !staging.hidden?.has(FIRST_SKY);
    group.position.set(works.stage.from, works.stage.y, 0);
    this.#cloths.set(this.skies.down, this.skies.up);
  }
}

function towards(value: number, wanted: number, seconds: number): number {
  return wanted + (value - wanted) * Math.exp(-seconds / (wanted > value ? RISES : SETTLES));
}
