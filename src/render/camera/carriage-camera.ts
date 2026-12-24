import { MathUtils } from 'three';
import { CARRIAGE } from '../works.ts';
import type { Works } from '../works.ts';
import { createPose } from './pose.ts';
import type { CameraPose } from './pose.ts';

/** From art direction's study: level, on the middle of a window, behind the passengers' heads. */
const FOV = 54;
const EYE_HEIGHT = 1.72;
const EYE_BACK = 1.36;
/** How far the view leans after the pointer, in metres at the window. */
const LEAN = { x: 0.7, y: 0.28 };
/** Windows from the middle one that the passenger can walk to on each side. */
const WINDOWS = 2;
const FOLLOW = 5;

/** The passenger's view: sitting in the carriage, looking out at the land. */
export class CarriageCamera {
  readonly pose: CameraPose = createPose();
  readonly #lean = { x: 0, y: 0 };
  readonly #goal = { x: 0, y: 0 };
  #window = 0;
  #walked = 0;

  /** Sits down at the middle window. */
  sit(): void {
    this.#window = this.#walked = 0;
    this.#lean.x = this.#lean.y = this.#goal.x = this.#goal.y = 0;
  }

  /** Leans towards the pointer, given from -1 to 1 across the frame. */
  lean(x: number, y: number): void {
    this.#goal.x = MathUtils.clamp(x, -1, 1);
    this.#goal.y = MathUtils.clamp(y, -1, 1);
  }

  /** Moves on to the next window, 1 to the right or -1 to the left. */
  walk(windows: number): void {
    this.#window = MathUtils.clamp(this.#window + windows, -WINDOWS, WINDOWS);
  }

  update(works: Works, seconds: number): void {
    const share = 1 - Math.exp(-FOLLOW * seconds);
    this.#lean.x += (this.#goal.x - this.#lean.x) * share;
    this.#lean.y += (this.#goal.y - this.#lean.y) * share;
    this.#walked += (this.#window - this.#walked) * share;

    const { eye, target } = this.pose;
    const x = (works.carriage.min.x + works.carriage.max.x) / 2 + this.#walked * CARRIAGE.window.apart;
    const y = works.carriage.min.y + EYE_HEIGHT;
    eye.set(x + this.#lean.x * 0.12, y, CARRIAGE.z + EYE_BACK);
    // Looks at a point on the land behind the glass, so that leaning turns the head a little.
    target.set(x + this.#lean.x * LEAN.x, y + this.#lean.y * LEAN.y, 0);
    this.pose.fov = FOV;
  }
}

/**
 * How far a point is inside the carriage: 1 inside, 0 from three metres away. Sound uses it to
 * muffle the shed.
 */
export function insideCarriage({ carriage: { min, max } }: Works, eye: { x: number; y: number; z: number }): number {
  const away = Math.hypot(
    Math.max(min.x - eye.x, eye.x - max.x, 0),
    Math.max(min.y - eye.y, eye.y - max.y, 0),
    Math.max(min.z - eye.z, eye.z - max.z, 0),
  );
  return MathUtils.clamp(1 - away / 3, 0, 1);
}
