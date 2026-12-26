import { createAudio } from '../audio/index.ts';
import { mountInterface } from '../interface/index.ts';
import type { GameInterface } from '../interface/index.ts';
import { View } from '../render/index.ts';
import { FixedClock, Simulation, TICKS_PER_SECOND } from '../sim/index.ts';
import type { Command, CommandResult, SimState } from '../sim/index.ts';
import { Autosave } from '../storage/index.ts';
import type { SaveStore } from '../storage/index.ts';
import { newGame } from './new-game.ts';

/** Connects the simulation to everything that shows it, and runs the frame loop. */
export class Game {
  readonly view: View;
  readonly saving: Autosave;
  readonly interface: GameInterface;
  simulation = new Simulation();
  /** Game seconds per real second. */
  speed = 1;

  readonly #clock = new FixedClock(TICKS_PER_SECOND);
  readonly #audio = createAudio();
  #running = false;
  #lastFrame: number | null = null;

  constructor(canvas: HTMLCanvasElement, interfaceRoot: HTMLElement, store: SaveStore) {
    const build = {
      dispatch: (command: Command) => this.dispatch(command),
      check: (command: Command) => this.simulation.check(command),
    };
    this.view = new View(canvas, build);
    this.saving = new Autosave(store, {
      state: () => this.simulation.state,
      replace: (state) => this.load(state),
      begin: newGame,
      timeAway: (seconds) => this.simulation.dispatch({ type: 'time-away', seconds }),
    });
    this.interface = mountInterface(interfaceRoot, {
      dispatch: (command) => this.dispatch(command),
      check: (command) => this.simulation.check(command),
      view: this.view,
      playCue: (name) => this.#audio.playCue(name),
      setVolume: (channel, volume) => this.#audio.setVolume(channel, volume),
      saving: this.saving,
    });
  }

  /** Issues a command for the player. What they did is stored within about a second. */
  dispatch(command: Command): CommandResult {
    const result = this.simulation.dispatch(command);
    if (result.ok) this.saving.saveSoon();
    return result;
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

  /** Plays on without drawing. Unlike a fast-forward, everyone hears of everything that happens. */
  play(ticks: number): void {
    for (let i = 0; i < ticks; i++) {
      this.simulation.step();
      const { state } = this.simulation;
      const events = this.simulation.takeEvents();
      this.interface.update(state, events, 1 / TICKS_PER_SECOND);
      this.#audio.update(state, events, { alpha: 1, ...this.view.listener() });
    }
  }

  /** Draws the current state once and hands out pending events. `seconds` is real time since the last. */
  draw(seconds = 0): void {
    const { state } = this.simulation;
    const events = this.simulation.takeEvents();
    const { alpha } = this.#clock;
    this.view.note = this.#audio.tune();
    this.view.render(state, alpha, seconds, events);
    this.interface.update(state, events, seconds);
    for (const cue of this.view.takeCues()) this.#audio.playCue(cue);
    this.#audio.update(state, events, { alpha, ...this.view.listener() });
    this.saving.update();
    // Another tab has the game now. Playing on here would be progress that is lost.
    if (this.saving.status === 'other-tab') this.stop();
  }

  readonly #frame = (now: number): void => {
    if (!this.#running) return;
    requestAnimationFrame(this.#frame);
    const seconds = this.#lastFrame === null ? 0 : (now - this.#lastFrame) / 1000;
    this.#lastFrame = now;
    for (let ticks = this.#clock.push(seconds * this.speed); ticks > 0; ticks--) this.simulation.step();
    this.draw(seconds);
    this.view.pace(seconds);
    this.view.warmUp();
  };
}
