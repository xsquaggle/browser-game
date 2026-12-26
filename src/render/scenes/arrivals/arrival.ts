/**
 * Something large that the player has bought arrives in the shed. The camera goes there for a few seconds, looks,
 * and comes back to where it was. The game goes on all the while, and whoever takes hold of the camera keeps it.
 *
 * Players who asked for less motion keep their view. What arrives, arrives there as well.
 */
import type { Object3D } from 'three';
import { TICKS_PER_SECOND } from '../../../sim/index.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import type { CameraDirector } from '../../camera/director.ts';
import type { CameraPose } from '../../camera/pose.ts';
import type { Staging } from '../../staging.ts';
import { Props } from '../props.ts';
import type { Cue, Scene, SceneFrame } from '../scenes.ts';
import { Visit } from '../visit.ts';
import type { Way } from '../visit.ts';

/** A longer step than this between two frames, in seconds, and nobody was looking when it came. */
const JUMP = 0.5;

export abstract class Arrival implements Scene {
  abstract readonly cues: readonly Cue[];
  /** How many seconds all of it lasts, and how many of them the camera stays, if it does not stay to the end. */
  protected abstract readonly seconds: number;
  protected readonly stays: number = Infinity;
  /** Whoever sits in the carriage sees it best from there, and stays. */
  protected readonly fromTheSeat: boolean = false;
  readonly #visit = new Visit();
  /** The game as it was at the last frame. */
  #before: { strips: ReadonlyState['strips']; count: number; now: number } | null = null;
  /** Ticks since the game began when it came, or null. */
  #since: number | null = null;
  #props: Props | null = null;

  /** How many of them there are. It arrives when this grows. */
  protected abstract count(state: ReadonlyState): number;
  /** Writes what the camera sees, `t` seconds after it was bought. */
  protected abstract look(frame: SceneFrame, t: number, pose: CameraPose): void;
  /** How the camera gets there. Asked once, as it comes. */
  protected way(_frame: SceneFrame): Way {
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
      const way = this.way(frame);
      this.look(frame, t, this.#visit.pose);
      if (!frame.calm && !(this.fromTheSeat && director.mode === 'carriage')) this.#visit.begin(director, way);
    }
    this.look(frame, t, this.#visit.pose);
    if (this.#visit.isOn(director) && t >= this.stays) this.#visit.end(director);
    this.#props.begin();
    const staging = this.stage(frame, t, this.#props);
    this.#props.end();
    return staging;
  }

  /** Nothing lies on the picture until the player wants to go on. */
  bare(): boolean {
    return this.#visit.wasOn;
  }

  skip(): boolean {
    if (!this.#visit.wasOn) return false;
    this.#since = null;
    return true;
  }

  leave(_stage: Object3D, director: CameraDirector): void {
    this.#visit.end(director);
    this.#props?.dispose();
    this.#props = null;
  }
}
