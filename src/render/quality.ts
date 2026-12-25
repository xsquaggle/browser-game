/**
 * How much work goes into a picture. The player can choose, or leave it to the game, which then
 * starts with everything and takes away only what the computer cannot keep up with.
 */
export type Detail = 'low' | 'medium' | 'high';

export interface Quality {
  /** Pixels drawn for each pixel of the page, at most. */
  pixelRatio: number;
  /** Pixels along the longer side of the shadow map. */
  shadowMap: number;
  /** Things on the land are drawn in full up to this many metres from the camera. */
  nearDistance: number;
}

export const QUALITY: Readonly<Record<Detail, Quality>> = {
  low: { pixelRatio: 0.8, shadowMap: 2048, nearDistance: 12 },
  medium: { pixelRatio: 1.25, shadowMap: 2048, nearDistance: 20 },
  high: { pixelRatio: 2, shadowMap: 4096, nearDistance: 26 },
};

const STEPS: readonly Detail[] = ['high', 'medium', 'low'];
/** Frames that are looked at together. */
const WINDOW = 90;
/** A picture that takes longer than this is too slow. Just over 50 frames a second. */
const SLOW = 1 / 52;
/** Windows in a row that have to be slow before anything changes. */
const PATIENCE = 2;
/** A step that makes frames no faster than this share of before was no help, and is taken back. */
const HELPED = 0.9;
/** A gap this long is a hidden tab or a loading game, and says nothing about drawing. */
const PAUSE = 0.25;

/** Finds the most detail that the computer keeps up with, by the time between frames. */
export class Governor {
  #step = 0;
  /** The least detail it may choose. Rises to where a step stopped helping. */
  #last = STEPS.length - 1;
  #times: number[] = [];
  #slowWindows = 0;
  /** Seconds a frame took before the last step down, while that step is on trial. */
  #before: number | null = null;

  get detail(): Detail {
    return STEPS[this.#step]!;
  }

  /** Call once per frame shown, with the real seconds since the one before. */
  frame(seconds: number): Detail {
    if (seconds > PAUSE) {
      this.#times = [];
      return this.detail;
    }
    this.#times.push(seconds);
    if (this.#times.length === WINDOW) {
      const [typical] = this.#times.sort((a, b) => a - b).slice(WINDOW / 2);
      this.#times = [];
      this.#judge(typical!);
    }
    return this.detail;
  }

  #judge(typical: number): void {
    if (this.#before !== null) {
      const helped = typical < this.#before * HELPED;
      this.#before = null;
      if (!helped) {
        // Something else holds it back, such as a screen that shows 30 pictures a second.
        this.#step -= 1;
        this.#last = this.#step;
        return;
      }
    }
    this.#slowWindows = typical > SLOW ? this.#slowWindows + 1 : 0;
    if (this.#slowWindows < PATIENCE || this.#step >= this.#last) return;
    this.#slowWindows = 0;
    this.#before = typical;
    this.#step += 1;
  }
}
