import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import { setSway } from '../techart/style/sway.ts';
import { JUMP } from './motion.ts';
import type { Moment } from './motion.ts';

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

/**
 * The hall shakes a little while the belt runs, and whatever hangs in it swings: the lamps over the machines
 * and the sandbags that balance the sky. It draws nothing itself. Models say what hangs, with `hung()`.
 */
export class HallLife {
  /** How hard the building shakes, and how hard that has reached what hangs in it. */
  #building = 0;
  #shake = 0;
  #seconds = 0;
  #strip: DeepReadonly<Strip> | null = null;

  /** How hard everything swings now, 0 to a little over 1. */
  get shake(): number {
    return this.#shake;
  }

  /** Call it on every frame, with the strip that the passengers watch and the real seconds since the last frame. */
  sync(strip: DeepReadonly<Strip>, { passed: ticks }: Moment, seconds: number): void {
    const wanted = Math.min(1.2, Math.sqrt((strip.moved * TICKS_PER_SECOND) / HARDEST));
    if (strip !== this.#strip || ticks > JUMP) {
      // A loaded save is another object, and time may jump. Whoever opens the game finds it as it would be after a while.
      this.#building = this.#shake = wanted;
      this.#strip = strip;
    }
    const passed = Math.min(seconds, LONGEST_FRAME);
    this.#building = towards(this.#building, wanted, passed);
    this.#shake = towards(this.#shake, this.#building, passed);
    this.#seconds += passed;
    setSway(this.#shake, this.#seconds);
  }
}

function towards(value: number, wanted: number, seconds: number): number {
  return wanted + (value - wanted) * Math.exp(-seconds / (wanted > value ? RISES : SETTLES));
}
