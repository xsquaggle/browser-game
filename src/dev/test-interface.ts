import type { Game } from '../app/game.ts';
import { getModel, modelIds } from '../models/registry.ts';
import type { Model } from '../models/types.ts';
import { BUDGETS, viewpoints } from '../render/index.ts';
import type { TurntablePose, ViewpointName } from '../render/index.ts';
import { TICKS_PER_SECOND, createState, hashState, readSave, writeSave } from '../sim/index.ts';
import type { Command, CommandResult, LoadResult, SimState } from '../sim/index.ts';
import type { SaveStatus } from '../storage/index.ts';
import { inspectFrame, thumbnailOfPng } from './inspect.ts';
import type { FrameReport } from './inspect.ts';

/**
 * `window.testInterface`, in development builds only. It lets a script or an agent
 * play without guessing at pixels. Everything it takes and returns is plain data, so
 * all of it can be called from outside the page.
 */
export interface TestInterface {
  /** A copy of the whole simulation state. */
  state(): SimState;
  /** A short fingerprint of the state, for comparing two runs. */
  hash(): string;
  /** Issues a command exactly as the player's click would. */
  dispatch(command: Command): CommandResult;

  /** Stops time. Nothing moves until resume(), advanceTicks() or advanceSeconds(). */
  pause(): void;
  resume(): void;
  /** Game seconds per real second while running. */
  setSpeed(speed: number): void;
  /** Runs game time at full speed, then draws. Works paused or running. */
  advanceTicks(ticks: number): void;
  advanceSeconds(seconds: number): void;

  /** Starts an empty factory. */
  reset(seed?: number): void;
  save(): string;
  /** Loads a save. A refused save leaves the running factory as it was. */
  load(text: string): LoadResult;

  /** Stores the game in the browser now, as autosave would. True if that worked. */
  storeNow(): boolean;
  /** Whether saving in the browser works, and why a stored game was refused. */
  saving(): { status: SaveStatus; refusal: string | null };

  viewpoints(): string[];
  lookFrom(name: string): void;
  models(): { id: string; class: Model['class'] }[];
  /** Pauses, and shows one model on a turntable until lookFrom() is called. */
  showModel(id: string, pose: TurntablePose): void;

  /** Measures the current frame. Pauses, because a running game has moved on by then. */
  inspectFrame(): FrameReport;
  thumbnailOfPng(base64: string): Promise<FrameReport['thumbnail']>;
  budgets(): typeof BUDGETS;
}

declare global {
  interface Window {
    testInterface?: TestInterface;
  }
}

export function installTestInterface(game: Game): void {
  let shown: { id: string; pose: (pose: TurntablePose) => void } | null = null;

  const api: TestInterface = {
    state: () => structuredClone(game.simulation.state) as SimState,
    hash: () => hashState(game.simulation.state),
    dispatch: (command) => game.simulation.dispatch(command),

    pause: () => game.stop(),
    resume: () => game.start(),
    setSpeed: (speed) => {
      game.speed = speed;
    },
    advanceTicks: (ticks) => {
      game.simulation.fastForward(ticks);
      game.draw();
    },
    advanceSeconds: (seconds) => api.advanceTicks(Math.round(seconds * TICKS_PER_SECOND)),

    reset: (seed) => {
      game.load(createState(seed));
      game.draw();
    },
    save: () => writeSave(game.simulation.state),
    load: (text) => {
      const result = readSave(text);
      if (result.ok) {
        game.load(result.state);
        game.draw();
      }
      return result;
    },

    storeNow: () => game.saving.save(),
    saving: () => ({ status: game.saving.status, refusal: game.saving.refusal }),

    viewpoints: () => Object.keys(viewpoints),
    lookFrom: (name) => {
      if (!Object.hasOwn(viewpoints, name)) throw new Error(`No viewpoint "${name}"`);
      shown = null;
      game.view.lookFrom(name as ViewpointName);
      game.draw();
    },
    models: () => modelIds().map((id) => ({ id, class: getModel(id).class })),
    showModel: (id, pose) => {
      game.stop();
      if (shown?.id !== id) shown = { id, pose: game.view.showModel(id) };
      shown.pose(pose);
      game.view.redraw();
    },

    inspectFrame: () => {
      game.stop();
      return inspectFrame(game.view);
    },
    thumbnailOfPng,
    budgets: () => BUDGETS,
  };
  window.testInterface = api;
}
