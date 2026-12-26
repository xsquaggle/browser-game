/**
 * Something large that the player has bought arrives in the shed. The camera goes there for a few seconds, looks,
 * and comes back to where it was. The game goes on all the while, and whoever takes hold of the camera keeps it.
 *
 * Players who asked for less motion keep their view. What arrives, arrives there as well.
 */
import type { Object3D } from 'three';
import { TICKS_PER_SECOND } from '../../../sim/index.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import type { CameraDirector, CameraMode } from '../../camera/director.ts';
import { copyPose, createPose } from '../../camera/pose.ts';
import type { CameraPose } from '../../camera/pose.ts';
import type { Staging } from '../../staging.ts';
import { Props } from '../props.ts';
import type { Cue, Scene, SceneFrame } from '../scenes.ts';

/** A longer step than this between two frames, in seconds, and nobody was looking when it came. */
const JUMP = 0.5;
/** Seconds for the way there and back. Large things move slowly, and so does whoever looks at them. */
const GLIDE = 1.6;

export abstract class Arrival implements Scene {
  abstract readonly cues: readonly Cue[];
  /** How many seconds all of it lasts, and how many of them the camera stays, if it does not stay to the end. */
  protected abstract readonly seconds: number;
  protected readonly stays: number = Infinity;
  /** Whoever sits in the carriage sees it best from there, and stays. */
  protected readonly fromTheSeat: boolean = false;
  readonly #pose = createPose();
  /** The game as it was at the last frame. */
  #before: { strips: ReadonlyState['strips']; count: number; now: number } | null = null;
  /** Ticks since the game began when it came, or null. */
  #since: number | null = null;
  #props: Props | null = null;
  /** Where the player was, or null if the camera does not go there. */
  #from: Exclude<CameraMode, 'shot'> | null = null;
  /** The camera is ours. */
  #ours = false;
  /** It is there and back without a move. */
  #cuts = false;

  /** How many of them there are. It arrives when this grows. */
  protected abstract count(state: ReadonlyState): number;
  /** Writes what the camera sees, `t` seconds after it was bought. */
  protected abstract look(frame: SceneFrame, t: number, pose: CameraPose): void;
  /** How the camera gets there: with a cut if something solid lies on the way, and not at all if there is nothing to see. Asked once, as it comes. */
  protected way(_frame: SceneFrame): 'glide' | 'cut' | 'none' {
    return 'glide';
  }
  /** What is different in the picture until then, and what the scene brings along. */
  protected abstract stage(frame: SceneFrame, t: number, props: Props): Staging;

  time({ state, now }: SceneFrame): number | null {
    const count = this.count(state);
    const before = this.#before;
    if (before?.strips !== state.strips) this.#since = null;
    else if (count > before.count && now - before.now < JUMP * TICKS_PER_SECOND) this.#since = now;
    this.#before = { strips: state.strips, count, now };
    if (this.#since === null) return null;
    const t = (now - this.#since) / TICKS_PER_SECOND;
    if (t >= this.seconds || state.arrival !== 'running') this.#since = null;
    return this.#since === null ? null : t;
  }

  draw(frame: SceneFrame, t: number, stage: Object3D, director: CameraDirector): Staging {
    if (!this.#props) {
      this.#props = new Props(stage);
      const { mode } = director;
      const way = this.way(frame);
      this.#cuts = way === 'cut';
      this.look(frame, t, this.#pose);
      if (way !== 'none' && !frame.calm && mode !== 'shot' && !(this.fromTheSeat && mode === 'carriage')) {
        this.#from = mode;
        // Of no length, so that it is held, and whoever takes hold of the camera gets it.
        director.play({ seconds: 0, frame: (pose) => void copyPose(pose, this.#pose) }, { then: 'hold', cut: this.#cuts || mode === 'carriage', glide: GLIDE });
      }
    }
    this.look(frame, t, this.#pose);
    this.#ours = this.#from !== null && director.mode === 'shot';
    if (t >= this.stays) this.#goBack(director);
    this.#props.begin();
    const staging = this.stage(frame, t, this.#props);
    this.#props.end();
    return staging;
  }

  /** Nothing lies on the picture until the player wants to go on. */
  bare(): boolean {
    return this.#ours;
  }

  skip(): boolean {
    if (!this.#ours) return false;
    this.#since = null;
    return true;
  }

  leave(_stage: Object3D, director: CameraDirector): void {
    this.#goBack(director);
    this.#props?.dispose();
    this.#props = this.#from = null;
  }

  /** To where the player was, unless the player has gone elsewhere. */
  #goBack(director: CameraDirector): void {
    if (this.#ours && this.#from && director.mode === 'shot') director.comeBack(this.#from, this.#cuts ? 0 : GLIDE);
    this.#ours = false;
  }
}
