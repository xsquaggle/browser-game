import { PerspectiveCamera, Vector3 } from 'three';
import type { Camera, WebGLRenderer } from 'three';
import type { ReadonlyState } from '../sim/index.ts';
import { Builder } from './builder.ts';
import type { BuildLink } from './builder.ts';
import { CameraDirector } from './camera/director.ts';
import { Controls } from './controls.ts';
import { createRenderer, fitToCanvas } from './renderer.ts';
import type { Stage } from './stage.ts';
import { Turntable } from './turntable.ts';
import type { TurntablePose } from './turntable.ts';
import { viewpoints } from './viewpoints.ts';
import type { ViewpointName } from './viewpoints.ts';
import { World } from './world.ts';
import { worksOf } from './works.ts';

/** Everything drawn on the canvas: the world, or one model on the turntable. */
export class View {
  readonly renderer: WebGLRenderer;
  readonly director: CameraDirector;
  /** The player's tools. The interface chooses machines through this. */
  readonly builder: Builder;
  readonly controls: Controls;
  readonly #world = new World();
  readonly #camera = new PerspectiveCamera(40, 1, 0.1, 600);
  #turntable: Turntable | null = null;
  #viewpoint: ViewpointName | null = null;
  /** Seconds since the world was last brought up to date. */
  #passed = 0;

  constructor(canvas: HTMLCanvasElement, link: BuildLink) {
    this.renderer = createRenderer(canvas);
    this.director = new CameraDirector(this.#camera);
    this.director.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.builder = new Builder(link);
    this.controls = new Controls(canvas, this.#camera, this.director, this.builder);
  }

  /** Holds a named viewpoint until the player moves the camera. */
  lookFrom(name: ViewpointName): void {
    this.#leaveTurntable();
    this.#viewpoint = name;
  }

  /** Swaps the world for a single model. showWorld() and lookFrom() swap it back. */
  showModel(modelId: string): (pose: TurntablePose) => void {
    this.#leaveTurntable();
    const turntable = new Turntable(modelId);
    this.#turntable = turntable;
    this.controls.enabled = false;
    return (pose) => {
      fitToCanvas(this.renderer);
      turntable.pose(pose, this.#aspect());
    };
  }

  showWorld(): void {
    this.#leaveTurntable();
  }

  /**
   * Draws a frame. `alpha` is how far it lies between the last tick (0) and the next (1).
   * `seconds` is the real time since the last frame, for the camera and the tools.
   */
  render(state: ReadonlyState, alpha: number, seconds: number): void {
    this.prepare(state, alpha, seconds);
    this.redraw();
  }

  /** Everything that a frame needs before it is drawn. The part of a frame that our code spends. */
  prepare(state: ReadonlyState, alpha: number, seconds: number): void {
    fitToCanvas(this.renderer);
    if (this.#turntable) return;
    this.advance(state, seconds);
    this.#world.sync(state, alpha, this.#camera.position, this.builder, this.#passed);
    this.#passed = 0;
  }

  /** Moves the camera and the tools on without drawing. */
  advance(state: ReadonlyState, seconds: number): void {
    this.#passed += seconds;
    const works = worksOf(state);
    if (this.#viewpoint) this.director.hold(viewpoints[this.#viewpoint](state, works, this.#aspect()));
    this.#viewpoint = null;
    this.controls.update(state, works, seconds);
    this.director.update(works, this.#aspect(), seconds);
  }

  /** Draws what is already set up once more. */
  redraw(): void {
    this.stage.light.use(this.renderer.domElement.height);
    this.renderer.render(this.stage.scene, this.#activeCamera());
  }

  /** Where sound is heard from. `inside` is 1 in the carriage and 0 out in the shed. */
  listener(): { inside: number; position: Vector3; right: Vector3 } {
    const right = new Vector3().setFromMatrixColumn(this.#camera.matrixWorld, 0);
    return { inside: this.director.inside, position: this.#camera.position, right };
  }

  /** Where a point of the world is on the page, in pixels. */
  toScreen(point: Vector3): { x: number; y: number } {
    const { left, top, width, height } = this.renderer.domElement.getBoundingClientRect();
    const { x, y } = point.clone().project(this.#camera);
    return { x: left + ((x + 1) / 2) * width, y: top + ((1 - y) / 2) * height };
  }

  /** The stage on screen now. */
  get stage(): Stage {
    return (this.#turntable ?? this.#world).stage;
  }

  #leaveTurntable(): void {
    this.#turntable?.dispose();
    this.#turntable = null;
    this.controls.enabled = true;
  }

  #activeCamera(): Camera {
    return this.#turntable?.camera ?? this.#camera;
  }

  #aspect(): number {
    const { width, height } = this.renderer.domElement;
    return width / height;
  }
}
