import { PerspectiveCamera, Vector3 } from 'three';
import type { Camera, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ReadonlyState } from '../sim/index.ts';
import { createRenderer, fitToCanvas } from './renderer.ts';
import type { Stage } from './stage.ts';
import { Turntable } from './turntable.ts';
import type { TurntablePose } from './turntable.ts';
import { viewpoints } from './viewpoints.ts';
import type { ViewpointName } from './viewpoints.ts';
import { World } from './world.ts';

/** Everything drawn on the canvas: the world, or one model on the turntable. */
export class View {
  readonly renderer: WebGLRenderer;
  readonly #world = new World();
  readonly #camera = new PerspectiveCamera(40, 1, 0.1, 500);
  readonly #controls: OrbitControls;
  #turntable: Turntable | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = createRenderer(canvas);
    // PLACEHOLDER camera control. The rendering owner designs the real one.
    this.#controls = new OrbitControls(this.#camera, canvas);
    this.#controls.maxPolarAngle = Math.PI * 0.49;
    this.lookFrom('shed');
  }

  lookFrom(name: ViewpointName): void {
    const { position, target } = viewpoints[name];
    this.#leaveTurntable();
    this.#controls.enabled = true;
    this.#camera.position.set(...position);
    this.#controls.target.set(...target);
    this.#controls.update();
  }

  /** Swaps the world for a single model. lookFrom() swaps it back. */
  showModel(modelId: string): (pose: TurntablePose) => void {
    this.#leaveTurntable();
    const turntable = new Turntable(modelId);
    this.#turntable = turntable;
    this.#controls.enabled = false;
    return (pose) => {
      fitToCanvas(this.renderer);
      turntable.pose(pose, this.#aspect());
    };
  }

  render(state: ReadonlyState, alpha: number): void {
    if (fitToCanvas(this.renderer) || this.#camera.aspect !== this.#aspect()) {
      this.#camera.aspect = this.#aspect();
      this.#camera.updateProjectionMatrix();
    }
    if (!this.#turntable) this.#world.sync(state, alpha, this.#camera.position);
    this.redraw();
  }

  /** Draws what is already set up once more. */
  redraw(): void {
    this.stage.light.use(this.renderer.domElement.height);
    this.renderer.render(this.stage.scene, this.#activeCamera());
  }

  /** Where sound is heard from. `inside` stays 0 until there is a carriage to be in. */
  listener(): { inside: number; position: Vector3; right: Vector3 } {
    this.#camera.updateMatrixWorld();
    const right = new Vector3().setFromMatrixColumn(this.#camera.matrixWorld, 0);
    return { inside: 0, position: this.#camera.position, right };
  }

  /** The stage on screen now. */
  get stage(): Stage {
    return (this.#turntable ?? this.#world).stage;
  }

  #leaveTurntable(): void {
    this.#turntable?.dispose();
    this.#turntable = null;
  }

  #activeCamera(): Camera {
    return this.#turntable?.camera ?? this.#camera;
  }

  #aspect(): number {
    const { width, height } = this.renderer.domElement;
    return width / height;
  }
}
