import { createAudio } from '../audio/index.ts';
import { mountInterface } from '../interface/index.ts';
import { View } from '../render/index.ts';
import { FixedClock, Simulation, TICKS_PER_SECOND } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';

/** Connects the simulation to everything that shows it, and runs the frame loop. */
export class Game {
  readonly view: View;
  simulation = new Simulation();
  /** Game seconds per real second. */
  speed = 1;

  readonly #clock = new FixedClock(TICKS_PER_SECOND);
  readonly #interface;
  readonly #audio = createAudio();
  #running = false;
  #lastFrame: number | null = null;

  constructor(canvas: HTMLCanvasElement, interfaceRoot: HTMLElement) {
    this.view = new View(canvas);
    this.#interface = mountInterface(interfaceRoot, {
      dispatch: (command) => this.simulation.dispatch(command),
      playCue: (name) => this.#audio.playCue(name),
      setVolume: (channel, volume) => this.#audio.setVolume(channel, volume),
    });
  }

  /** Replaces the running factory, for example with a loaded save. */
  load(state: SimState): void {
    this.simulation = new Simulation(state);
    this.#clock.reset();
  }

  start(): void {
    if (this.#running) return;
    this.#running = true;
    this.#lastFrame = null;
    requestAnimationFrame(this.#frame);
  }

  /** Stops both time and drawing. */
  stop(): void {
    this.#running = false;
  }

  /** Draws the current state once and hands out pending events. */
  draw(): void {
    const { state } = this.simulation;
    const events = this.simulation.takeEvents();
    const { alpha } = this.#clock;
    this.view.render(state, alpha);
    this.#interface.update(state, events);
    this.#audio.update(state, events, { alpha, ...this.view.listener() });
  }

  readonly #frame = (now: number): void => {
    if (!this.#running) return;
    requestAnimationFrame(this.#frame);
    const seconds = this.#lastFrame === null ? 0 : (now - this.#lastFrame) / 1000;
    this.#lastFrame = now;
    for (let ticks = this.#clock.push(seconds * this.speed); ticks > 0; ticks--) this.simulation.step();
    this.draw();
  };
}
