/**
 * Something soft that hangs on something that moves: two weights, one below the other, on strings that cannot stretch. That is
 * enough for a nightcap. It lags behind when its head is pulled away, overshoots, and comes to rest straight down.
 */
import { Vector3 } from 'three';

const GRAVITY = 9.8;
/** The longest step in seconds that swings right, and the most that one frame may ask for. */
const STEP = 1 / 120;
const MOST = 0.05;
/** Of the length of its string, a weight hangs at least so much below its head. A cap may fly, but not over the head. */
const LEAST = 0.3;
/** An anchor that has moved further than this in one frame has been put somewhere else. In metres. */
const JUMP = 4;

interface Weight { at: Vector3; before: Vector3 }

const weight = (): Weight => ({ at: new Vector3(), before: new Vector3() });
const held = new Vector3();
const moved = new Vector3();
const string = new Vector3();

export class Pendulum {
  readonly #weights: readonly [Weight, Weight] = [weight(), weight()];
  readonly #anchor = new Vector3();
  readonly #length: number;
  /** How much of its speed it keeps for each second. */
  readonly #keeps: number;
  #rests = true;

  /** `length` is that of each of the two strings in metres. */
  constructor(length: number, keeps: number) {
    this.#length = length;
    this.#keeps = keeps;
  }

  /** Hangs still from the next call on. */
  rest(): void {
    this.#rests = true;
  }

  /** Call once per frame. `push` pushes both weights along x, in metres per second squared. */
  sync(anchor: Vector3, seconds: number, push = 0): void {
    const [upper, lower] = this.#weights;
    if (this.#rests || anchor.distanceTo(this.#anchor) > JUMP) {
      this.#rests = false;
      this.#anchor.copy(anchor);
      for (const [i, { at, before }] of this.#weights.entries()) before.copy(at.copy(anchor).setY(anchor.y - this.#length * (i + 1)));
      return;
    }
    const time = Math.min(seconds, MOST);
    const steps = Math.ceil(time / STEP);
    if (steps === 0) return;
    const step = time / steps;
    const keeps = this.#keeps ** step;
    for (let i = 1; i <= steps; i++) {
      held.lerpVectors(this.#anchor, anchor, i / steps);
      for (const { at, before } of this.#weights) {
        moved.subVectors(at, before).multiplyScalar(keeps);
        before.copy(at);
        at.add(moved);
        at.x += push * step * step;
        at.y -= GRAVITY * step * step;
      }
      for (let pass = 0; pass < 3; pass++) {
        // The head does not give way, and both ends of the lower string do.
        string.subVectors(upper.at, held);
        upper.at.copy(held).addScaledVector(string, this.#length / Math.max(1e-6, string.length()));
        string.subVectors(lower.at, upper.at);
        const wrong = 0.5 * (1 - this.#length / Math.max(1e-6, string.length()));
        upper.at.addScaledVector(string, wrong);
        lower.at.addScaledVector(string, -wrong);
        upper.at.y = Math.min(upper.at.y, held.y - LEAST * this.#length);
        lower.at.y = Math.min(lower.at.y, upper.at.y - LEAST * this.#length);
      }
    }
    this.#anchor.copy(anchor);
  }

  /** Which way the upper half hangs, and which way the lower, with a length of 1. */
  hangs(into: Vector3): Vector3 {
    return into.subVectors(this.#weights[0].at, this.#anchor).normalize();
  }

  trails(into: Vector3): Vector3 {
    return into.subVectors(this.#weights[1].at, this.#weights[0].at).normalize();
  }
}
