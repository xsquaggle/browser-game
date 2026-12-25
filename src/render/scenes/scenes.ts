/**
 * The big moments, in which the world itself changes and the camera is not the player's. Each scene
 * is a pure function of the state and of the time in it, worked out from the game's own ticks. So a
 * game that is opened in the middle of one goes on from there, and so does a tab that was hidden.
 */
import type { Object3D } from 'three';
import type { ReadonlyState } from '../../sim/index.ts';
import type { CameraDirector } from '../camera/director.ts';
import { NO_STAGING } from '../staging.ts';
import type { Staging } from '../staging.ts';
import type { Works } from '../works.ts';

/** What a scene is given for every frame. */
export interface SceneFrame {
  state: ReadonlyState;
  /** Where everything stands in the game, before the scene moves it. */
  works: Works;
  /** Ticks since the game began, at the moment on screen. */
  now: number;
  /** Width by height of the picture. */
  aspect: number;
  /** For players who asked for less motion: the camera stands still, or cuts. */
  calm: boolean;
}

/** A sound that belongs to a moment of a scene. */
export interface Cue {
  /** Seconds into the scene. */
  at: number;
  /** A file in src/audio/cues. */
  name: string;
}

/** How far the train or the works have rolled since they began to move, for the music. */
export interface Rolling {
  on: 'works' | 'rails';
  /** Only ever grows. */
  metres: number;
}

/** What the last scene asks of the interface. */
export interface EndingStatus {
  /** Which of `endingLines` in src/words is being said now. */
  line: number | null;
  /** The arrival card lies on the picture. */
  card: boolean;
  /** Nothing else of the interface does. */
  bare: boolean;
}

export interface Scene {
  /** Seconds into the scene, or null while it is not on. */
  time(frame: SceneFrame): number | null;
  /** What to draw `t` seconds into the scene. `stage` is where the scene hangs what it brings along. */
  draw(frame: SceneFrame, t: number, stage: Object3D, director: CameraDirector): Staging;
  /** Puts away all it has brought, because it is over or another game has been loaded. */
  leave(stage: Object3D, director: CameraDirector): void;
  /** In order of time. */
  readonly cues: readonly Cue[];
  rolling?(frame: SceneFrame, t: number): Rolling | null;
  /** 0 under a roof, 1 under the open sky. */
  outdoors?(t: number): number;
  /** The works stand in the picture, though in the rules they run on. */
  still?(t: number): boolean;
  ending?(frame: SceneFrame, t: number): EndingStatus;
  /** Nothing of the interface lies on the picture, though the game goes on. */
  bare?(t: number): boolean;
  /** Goes straight to the end, if that may be done by now. */
  skip?(t: number): boolean;
}

/** A longer step than this many seconds is a loaded game or a hidden tab. Sounds in between are not made up for. */
const JUMP = 0.5;

export class Scenes {
  readonly #scenes: readonly Scene[];
  readonly #stage: Object3D;
  readonly #director: CameraDirector;
  /** The scene that is on, and the seconds into it at the last frame. */
  #on: { scene: Scene; t: number; frame: SceneFrame } | null = null;
  readonly #cues: string[] = [];

  constructor(stage: Object3D, director: CameraDirector, scenes: readonly Scene[] = []) {
    this.#stage = stage;
    this.#director = director;
    this.#scenes = scenes;
  }

  /** Call once per frame, before the camera and the world are brought up to date. */
  update(state: ReadonlyState, works: Works, alpha: number, aspect: number): Staging {
    const frame: SceneFrame = { state, works, now: state.tick - 1 + alpha, aspect, calm: this.#director.calm };
    for (const scene of this.#scenes) {
      const t = scene.time(frame);
      if (t !== null) return this.#play(scene, t, frame);
    }
    this.#leave();
    return NO_STAGING;
  }

  /** The sounds that have come due since the last call. */
  takeCues(): string[] {
    return this.#cues.splice(0);
  }

  /** What the music needs to know. Empty while no scene is on. */
  get sound(): { rolling?: Rolling; outdoors?: number; still?: boolean } {
    if (!this.#on) return {};
    const { scene, frame, t } = this.#on;
    const rolling = scene.rolling?.(frame, t);
    return { ...(rolling && { rolling }), ...(scene.outdoors && { outdoors: scene.outdoors(t) }), ...(scene.still && { still: scene.still(t) }) };
  }

  /** Null while no part of the last scene is on. */
  get ending(): EndingStatus | null {
    return this.#on?.scene.ending?.(this.#on.frame, this.#on.t) ?? null;
  }

  /** Whether the picture belongs to a scene, without anything on it. */
  get bare(): boolean {
    return this.#on !== null && (this.ending?.bare ?? this.#on.scene.bare?.(this.#on.t) ?? false);
  }

  /** The player has seen enough. False if it is too early for that. */
  skip(): boolean {
    return this.#on?.scene.skip?.(this.#on.t) ?? false;
  }

  #play(scene: Scene, t: number, frame: SceneFrame): Staging {
    if (this.#on?.scene !== scene) this.#leave();
    // A scene that begins now has its first sounds. One that is found half over does not.
    const before = this.#on?.t ?? (t < JUMP ? -1 : t);
    if (t > before && (before < 0 || t - before < JUMP)) {
      this.#cues.push(...scene.cues.filter(({ at }) => at > before && at <= t).map(({ name }) => name));
    }
    this.#on = { scene, t, frame };
    return scene.draw(frame, t, this.#stage, this.#director);
  }

  #leave(): void {
    this.#on?.scene.leave(this.#stage, this.#director);
    this.#on = null;
  }
}
