/**
 * The camera goes to something for a few seconds, and comes back to where the player was. Whoever takes hold of it on
 * the way keeps it.
 */
import type { CameraDirector, CameraMode } from '../camera/director.ts';
import { copyPose, createPose } from '../camera/pose.ts';

/** Seconds for the way there and back. Large things move slowly, and so does whoever looks at them. */
const GLIDE = 1.6;

/** With a cut if something solid lies on the way, and not at all if there is nothing to see. */
export type Way = 'glide' | 'cut' | 'none';

export class Visit {
  /** What the camera sees there. Written on every frame. */
  readonly pose = createPose();
  /** Where the player was, or null if the camera has not gone anywhere. */
  #from: Exclude<CameraMode, 'shot'> | null = null;
  #ours = false;
  #cuts = false;

  /** Sets off to where `pose` is by now. */
  begin(director: CameraDirector, way: Way): void {
    const { mode } = director;
    if (way === 'none' || mode === 'shot') return;
    this.#from = mode;
    this.#cuts = way === 'cut';
    // Of no length, so that it is held, and whoever takes hold of the camera gets it.
    director.play({ seconds: 0, frame: (pose) => void copyPose(pose, this.pose) }, { then: 'hold', cut: this.#cuts || mode === 'carriage', glide: GLIDE });
  }

  /** Whether the camera is there, and not in the hands of the player. Ask once per frame. */
  isOn(director: CameraDirector): boolean {
    this.#ours = this.#from !== null && director.mode === 'shot';
    return this.#ours;
  }

  /** The same as at the last frame. */
  get wasOn(): boolean {
    return this.#ours;
  }

  /** To where the player was, unless the player has gone elsewhere. */
  end(director: CameraDirector): void {
    if (this.#ours && this.#from && director.mode === 'shot') director.comeBack(this.#from, this.#cuts ? 0 : GLIDE);
    this.#ours = false;
    this.#from = null;
  }
}
