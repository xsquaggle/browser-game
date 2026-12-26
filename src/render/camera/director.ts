import { MathUtils, Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import type { Works } from '../works.ts';
import { CarriageCamera, insideCarriage } from './carriage-camera.ts';
import { FreeCamera } from './free-camera.ts';
import { applyPose, copyPose, createPose, mixPoses, smooth } from './pose.ts';
import type { CameraPose } from './pose.ts';
import { throughWindow } from './shots.ts';
import type { Shot } from './shots.ts';

/** `carriage`: seated at the window. `shed`: the player's own camera. `shot`: a scripted move. */
export type CameraMode = 'carriage' | 'shed' | 'shot';

export interface ShotOptions {
  /** Where the camera is afterwards. `hold` keeps the last frame until it is told otherwise. */
  then?: 'shed' | 'carriage' | 'hold';
  /** Plays also for players who asked for less motion, because it has a calm version of its own. */
  firm?: boolean;
  /** Starts on the shot's first frame. Otherwise the camera glides there from where it is. */
  cut?: boolean;
  /** Seconds for that glide, if not the usual. */
  glide?: number;
  onEnd?: () => void;
}

/** Seconds for the reveal in a new game, and for every later trip through the window. */
const REVEAL = 7;
const TRIP = 2.4;
/** Seconds to glide from one way of looking to another. */
const GLIDE = 0.8;
/** Trips to and from the carriage start and end at least this far from the window. */
const RUN_UP = 16;

/** Owns the camera. Everything that moves it goes through here. */
export class CameraDirector {
  readonly free = new FreeCamera();
  readonly carriage = new CarriageCamera();
  /** Set to true for players who asked their system for less motion. Moves become cuts. */
  calm = false;

  readonly #camera: PerspectiveCamera;
  readonly #pose = createPose();
  readonly #from = createPose();
  #glided = Infinity;
  /** Seconds that the glide takes. */
  #glide = GLIDE;
  #mode: CameraMode = 'shed';
  #shot: { shot: Shot; at: number; options: ShotOptions } | null = null;
  #works: Works | null = null;

  constructor(camera: PerspectiveCamera) {
    this.#camera = camera;
  }

  get mode(): CameraMode {
    return this.#mode;
  }

  /** 1 inside the carriage, 0 out in the shed. */
  get inside(): number {
    return this.#works ? insideCarriage(this.#works, this.#pose.eye) : 0;
  }

  /** Sits down in the carriage without a move, as at the start of a new game. `glide` if the camera is there already. */
  startInCarriage(glide = false): void {
    this.carriage.sit();
    if (this.#works) this.carriage.update(this.#works, 0);
    this.#enter('carriage', !glide || this.calm);
  }

  /** Shows the whole works without a move, as when a save is opened. */
  startInShed(): void {
    this.free.showAll(true);
    this.#enter('shed', true);
  }

  /** After a scene, goes back to where the player was. Through the wall of the carriage there is only a cut. */
  comeBack(mode: Exclude<CameraMode, 'shot'>, glide = GLIDE): void {
    this.#enter(mode, this.calm || mode === 'carriage' || glide === 0, glide);
  }

  /** From the carriage back through the window. `reveal` is the slow one that opens the game. */
  leaveCarriage({ reveal = false, onEnd }: { reveal?: boolean; onEnd?: () => void } = {}): void {
    if (this.#mode !== 'carriage' || !this.#works) return;
    if (reveal) this.free.showAll(true);
    this.free.update(0);
    const outside = this.#runUp(this.free.pose);
    const shot = throughWindow(this.#works, this.carriage.pose, outside, reveal ? REVEAL : TRIP, true);
    this.play(shot, { then: 'shed', cut: true, ...(onEnd && { onEnd }) });
  }

  /** From anywhere in the shed in through the window. */
  enterCarriage(onEnd?: () => void): void {
    if (this.#mode !== 'shed' || !this.#works) return;
    this.carriage.sit();
    this.carriage.update(this.#works, 0);
    const shot = throughWindow(this.#works, this.carriage.pose, this.#runUp(this.#pose), TRIP, false);
    this.play(shot, { then: 'carriage', ...(onEnd && { onEnd }) });
  }

  /** Plays a scripted move. Another one replaces it. */
  play(shot: Shot, options: ShotOptions = {}): void {
    this.#shot = { shot, at: 0, options };
    this.#enter('shot', options.cut ?? false, options.glide);
    if (this.calm && !options.firm) this.skip();
  }

  /** Jumps to the end of the move that is playing. */
  skip(): void {
    if (this.#shot) this.#finish(this.#shot);
  }

  /** The player has taken hold of the camera. Ends a held frame, but not a move that is playing. */
  takeControl(): void {
    const shot = this.#shot;
    if (this.#mode !== 'shot' || !shot || shot.at < shot.shot.seconds) return;
    this.free.takeOver(this.#pose);
    this.#enter('shed', true);
  }

  /** Holds one pose until the player takes hold of the camera. */
  hold(pose: Readonly<CameraPose>): void {
    const still = copyPose(createPose(), pose);
    this.play({ seconds: 0, frame: (to) => void copyPose(to, still) }, { then: 'hold', cut: true });
  }

  /** Call once per frame. `seconds` is real time, so that the camera moves while the game is paused. */
  update(works: Works, aspect: number, seconds: number): void {
    this.#works = works;
    this.free.fit(works, aspect);
    // A long gap is a hidden tab or a slow moment. Moving on by all of it would look like a cut.
    const step = Math.min(seconds, 0.1);
    if (this.#shot && this.#mode === 'shot') {
      this.#shot.at += step;
      if (this.#shot.at >= this.#shot.shot.seconds) this.#finish(this.#shot);
    }
    if (this.#mode === 'shed') this.free.update(step);
    if (this.#mode === 'carriage') this.carriage.update(works, step);
    this.#glided += step / this.#glide;
    this.#compose();
    applyPose(this.#camera, this.#pose, aspect);
  }

  #compose(): void {
    const pose = this.#mode === 'carriage' ? this.carriage.pose : this.free.pose;
    if (this.#shot && this.#mode === 'shot') this.#shot.shot.frame(this.#pose, this.#shot.at);
    else copyPose(this.#pose, pose);
    if (this.#glided < 1) mixPoses(this.#pose, this.#from, this.#pose, smooth(this.#glided));
  }

  #finish({ shot, options }: { shot: Shot; options: ShotOptions }): void {
    const last = createPose();
    shot.frame(last, shot.seconds);
    this.#shot!.at = shot.seconds;
    const then = options.then ?? 'shed';
    if (then !== 'hold') {
      copyPose(this.#pose, last);
      this.#shot = null;
      if (then === 'shed') this.free.takeOver(last);
      this.#enter(then, this.calm);
    }
    options.onEnd?.();
  }

  #enter(mode: CameraMode, cut: boolean, glide = GLIDE): void {
    copyPose(this.#from, this.#pose);
    this.#glided = cut ? Infinity : 0;
    this.#glide = glide;
    this.#mode = mode;
    if (mode !== 'shot') this.#shot = null;
  }

  /** A pose far enough from the window to take a run at it. */
  #runUp(pose: Readonly<CameraPose>): CameraPose {
    const window = new Vector3(this.carriage.pose.eye.x, this.carriage.pose.eye.y, 0);
    const offset = new Vector3().subVectors(pose.eye, window);
    const back = createPose();
    copyPose(back, pose);
    if (offset.length() < RUN_UP) back.eye.copy(window).addScaledVector(offset.normalize(), RUN_UP);
    back.eye.z = Math.max(back.eye.z, MathUtils.lerp(0, RUN_UP, 0.6));
    return back;
  }
}
