import { Vector3 } from 'three';
import type { Group } from 'three';
import type { Game } from '../app/game.ts';
import { getModel, modelIds } from '../models/registry.ts';
import type { Model } from '../models/types.ts';
import type { PageName } from '../interface/index.ts';
import { baysOf } from '../render/bays.ts';
import { BUDGETS, viewpoints } from '../render/index.ts';
import type { BuildStatus, Builder, CameraMode, Detail, OnShow, PageSpot, TurntablePose, View, ViewpointName } from '../render/index.ts';
import { TICKS_PER_SECOND, createState, hashState, pathPoints, readSave, writeSave } from '../sim/index.ts';
import type { Command, CommandResult, LoadResult, SimState } from '../sim/index.ts';
import type { SaveStatus } from '../storage/index.ts';
import { regulatorAt } from '../render/fixtures.ts';
import { clearDepth } from '../render/camera/keep-clear.ts';
import { worksOf } from '../render/works.ts';
import { createGuides } from './guides.ts';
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
  /** The same, but slower: the interface hears of everything that happens, so its records are filled. */
  playSeconds(seconds: number): void;

  /** Starts an empty factory. */
  reset(seed?: number): void;
  save(): string;
  /** Loads a save. A refused save leaves the running factory as it was. */
  load(text: string): LoadResult;

  /** Stores the game in the browser now, as autosave would. True if that worked. */
  storeNow(): boolean;
  /** Whether saving in the browser works, and why a stored game was refused. */
  saving(): { status: SaveStatus; refusal: string | null };

  /** Where the camera is, and whether the player or a scripted move has it. */
  camera(): { mode: CameraMode; inside: number; eye: number[]; clearance: number; seen: number };
  /**
   * Starts a camera move: `sit` cuts to the carriage, `reveal` is the first pull-back through
   * the window, `leave` and `enter` are the short trips. Follow with advanceCamera().
   */
  moveCamera(move: 'sit' | 'reveal' | 'leave' | 'enter'): void;
  /** Lets real time pass for the camera and the tools, but not for the factory. */
  advanceCamera(seconds: number): void;

  /** Draws no pictures until told otherwise. Everything else goes on, and much faster without a graphics card. */
  setDrawing(on: boolean): void;

  /** Gets everything ready that the running game prepares bit by bit after it has started. Returns the milliseconds that each step took. */
  warmUp(): Promise<number[]>;

  /** Sets how much goes into a picture, or leaves it to the game with `auto`. Scripts begin with `high`. */
  setDetail(detail: Detail | 'auto'): void;
  /** How much goes into it now. */
  detail(): Detail;

  /** Pretends that something covers the edges of the canvas, in pixels. The works make room. */
  setMargins(margins: Parameters<View['setMargins']>[0]): void;
  /** Puts a bay in the spotlight, or none. */
  markBay(bay: Parameters<View['markBay']>[0]): void;

  /** What the player's tools are doing. */
  building(): BuildStatus & { peg: Builder['peg'] };
  /** Every machine, with the middle of its peg drum on the page. */
  drums(): (PageSpot & { machine: number })[];
  /** The middle of the station's top on the page. Null before its first part. */
  station(): PageSpot | null;
  /** The middle of the night carriage's lower edge on the page. Null while there is none. */
  night(): PageSpot | null;
  /** The axle of the crank, or of the regulator that it has become, on the page. */
  lever(): { x: number; y: number };
  /** Every bay, with the spot on the page that points at it. */
  bays(): { strip: string; run: string; bay: number; x: number; y: number }[];

  /** Shows or hides the outlines of the carriage and of what the camera keeps out of. */
  showGuides(shown: boolean): void;

  /** Turns to a page of the menu, or null to put it away. load() and reset() put it away too. */
  openMenu(page: PageName | null): void;

  /** Those from which there is something to see in this factory. */
  viewpoints(): string[];
  lookFrom(name: string): void;
  models(): { id: string; class: Model['class'] }[];
  /** Pauses, and shows one model on a turntable until lookFrom() is called. With `onShow` as the model room does it. */
  showModel(id: string, pose: TurntablePose, onShow?: OnShow): void;

  /** Measures the current frame. Pauses, because a running game has moved on by then. */
  inspectFrame(): FrameReport;
  thumbnailOfPng(base64: string): Promise<FrameReport['thumbnail']>;
  budgets(): typeof BUDGETS;

  /** What the last frame drew, and what the graphics card is holding. Quick, unlike inspectFrame(). */
  cost(): { drawCalls: number; triangles: number; geometries: number; textures: number; programs: number };
  /**
   * Plays on without sending anything to the canvas, which is quick. Returns the most draw calls and the most triangles that
   * a frame took, and what each model costs in the one with the most draw calls, its shadow included. The dearest comes first.
   */
  busiestFrame(seconds: number): { drawCalls: number; triangles: number; bill: { name: string; drawCalls: number; shadows: number; triangles: number }[] };
  /**
   * Plays on at 60 frames a second without drawing, and times what our own code does for each
   * frame, in milliseconds: the simulation's tick, if one is due, and the preparing.
   */
  timeFrames(frames: number): { tick: number[]; prepare: number[] };
}

declare global {
  interface Window {
    testInterface?: TestInterface;
  }
}

/** Up to this many ticks, time moves on as in the running game, with events. Beyond that it only skips. */
const PLAYED = 20;

export function installTestInterface(game: Game): void {
  let shown: { id: string; pose: (pose: TurntablePose) => void } | null = null;

  let guides: Group | null = null;
  const draw = game.view.renderer.render;
  // Scripts run without a graphics card, and would otherwise see detail go away as they watch.
  if (navigator.webdriver) game.view.setDetail('high');

  const api: TestInterface = {
    state: () => structuredClone(game.simulation.state) as SimState,
    hash: () => hashState(game.simulation.state),
    dispatch: (command) => game.dispatch(command),

    pause: () => game.stop(),
    resume: () => game.start(),
    setSpeed: (speed) => {
      game.speed = speed;
    },
    advanceTicks: (ticks) => {
      if (ticks > PLAYED) game.simulation.fastForward(ticks);
      else for (let i = 0; i < ticks; i++) game.simulation.step();
      game.draw(ticks / TICKS_PER_SECOND);
    },
    advanceSeconds: (seconds) => api.advanceTicks(Math.round(seconds * TICKS_PER_SECOND)),
    playSeconds: (seconds) => {
      game.play(Math.round(seconds * TICKS_PER_SECOND));
      game.draw();
    },

    reset: (seed) => {
      game.load(createState(seed));
      game.interface.openMenu(null);
      game.draw();
    },
    save: () => writeSave(game.simulation.state),
    load: (text) => {
      const result = readSave(text);
      if (result.ok) {
        game.load(result.state);
        game.interface.openMenu(null);
        game.draw();
      }
      return result;
    },

    storeNow: () => game.saving.save(),
    saving: () => ({ status: game.saving.status, refusal: game.saving.refusal }),

    camera: () => {
      const { inside, position } = game.view.listener();
      // Metres to spare in front of the works. Below 0 the camera is too close to something.
      const clearance = position.z - clearDepth(worksOf(game.simulation.state), position.x, position.y);
      // How many spots on the strips and the carriages are in the picture. With none, the player is lost.
      const page = game.view.renderer.domElement.getBoundingClientRect();
      const { carriage: { min, max }, roof } = worksOf(game.simulation.state);
      const windows = [0, 0.25, 0.5, 0.75, 1].flatMap((across) =>
        [0, 0.25, 0.5, 0.75, 1].map((up) => new Vector3(min.x + (max.x - min.x) * across, min.y + (roof - min.y) * up, max.z)));
      const seen = game.simulation.state.strips
        .flatMap((strip) => pathPoints(strip.path).map(({ x, y }) => new Vector3(x, y, strip.path.z)))
        .concat(windows)
        .map((point) => game.view.toScreen(point))
        .filter(({ x, y }) => x > page.left && x < page.right && y > page.top && y < page.bottom).length;
      return { mode: game.view.director.mode, inside, eye: position.toArray(), clearance, seen };
    },
    moveCamera: (move) => {
      const { director } = game.view;
      if (move === 'sit') director.startInCarriage();
      else if (move === 'enter') director.enterCarriage();
      else director.leaveCarriage({ reveal: move === 'reveal' });
      game.draw();
    },
    advanceCamera: (seconds) => {
      const frames = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < frames; i++) game.view.advance(game.simulation.state, seconds / frames);
      game.draw();
    },

    setDrawing: (on) => {
      game.view.renderer.render = on ? draw : () => {};
    },

    warmUp: async () => {
      const steps: number[] = [];
      for (let done = false; !done;) {
        const began = performance.now();
        done = game.view.warmUp();
        steps.push(performance.now() - began);
        await new Promise((next) => setTimeout(next));
      }
      return steps;
    },

    setDetail: (detail) => game.view.setDetail(detail),
    detail: () => game.view.detail,

    setMargins: (margins) => game.view.setMargins(margins),
    markBay: (bay) => game.view.markBay(bay),

    building: () => ({ ...game.view.builder.status, peg: game.view.builder.peg }),
    drums: () => game.simulation.state.machines.map(({ id }) => ({ machine: id, ...game.view.machineOnScreen(id)! })),
    station: () => game.view.stationOnScreen(),
    night: () => game.view.machineOnScreen('night'),
    lever: () => {
      const { state } = game.simulation;
      const { x, y, z } = regulatorAt(worksOf(state), state.locomotive ? 1 : 0);
      return game.view.toScreen(new Vector3(x, y, z));
    },
    bays: () =>
      game.simulation.state.strips.flatMap((strip) =>
        baysOf(strip).map(({ strip, run, bay, matrix }) => ({
          strip, run, bay, ...game.view.toScreen(new Vector3(0, 1.5, 0).applyMatrix4(matrix)),
        })),
      ),

    showGuides: (shown) => {
      guides?.removeFromParent();
      guides = shown ? createGuides(worksOf(game.simulation.state)) : null;
      if (guides) game.view.stage.scene.add(guides);
      game.draw();
    },

    openMenu: (page) => {
      game.interface.openMenu(page);
      game.draw();
    },

    viewpoints: () => game.view.viewpoints(game.simulation.state),
    lookFrom: (name) => {
      if (!Object.hasOwn(viewpoints, name)) throw new Error(`No viewpoint "${name}"`);
      shown = null;
      game.view.lookFrom(name as ViewpointName);
      game.draw();
    },
    models: () => modelIds().map((id) => ({ id, class: getModel(id).class })),
    showModel: (id, pose, onShow) => {
      game.stop();
      if (shown?.id !== id) shown = { id, pose: game.view.showModel(id, onShow) };
      shown.pose(pose);
      game.view.redraw();
    },

    inspectFrame: () => {
      game.stop();
      return inspectFrame(game.view);
    },
    thumbnailOfPng,
    budgets: () => BUDGETS,

    cost: () => {
      const { render, memory, programs } = game.view.renderer.info;
      return {
        drawCalls: render.calls,
        triangles: render.triangles,
        geometries: memory.geometries,
        textures: memory.textures,
        programs: programs?.length ?? 0,
      };
    },
    busiestFrame: (seconds) => {
      game.stop();
      const { view, simulation } = game;
      const gl = view.renderer.getContext() as WebGL2RenderingContext;
      const calls = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] as const;
      const busiest = { drawCalls: 0, triangles: 0, bill: [] as Row[] };
      try {
        // Our own properties hide those of the context until they are deleted.
        for (const call of calls) gl[call] = () => {};
        for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) {
          simulation.step();
          view.prepare(simulation.state, 1, 1 / TICKS_PER_SECOND, simulation.takeEvents());
          const bill = billOf(view);
          const { calls: drawCalls, triangles } = view.renderer.info.render;
          if (drawCalls > busiest.drawCalls) Object.assign(busiest, { drawCalls, bill });
          busiest.triangles = Math.max(busiest.triangles, triangles);
        }
      } finally {
        for (const call of calls) delete (gl as Partial<typeof gl>)[call];
      }
      game.draw();
      return busiest;
    },
    timeFrames: (frames) => {
      game.stop();
      const times = { tick: [] as number[], prepare: [] as number[] };
      const each = 60 / TICKS_PER_SECOND;
      for (let i = 0; i < frames; i++) {
        const start = performance.now();
        if (i % each === 0) game.simulation.step();
        const events = game.simulation.takeEvents();
        const ticked = performance.now();
        game.view.prepare(game.simulation.state, (i % each) / each, 1 / 60, events);
        if (i % each === 0) times.tick.push(ticked - start);
        times.prepare.push(performance.now() - ticked);
      }
      game.draw();
      return times;
    },
  };
  window.testInterface = api;
}

type Row = ReturnType<TestInterface['busiestFrame']>['bill'][number];

/** Everything goes through renderBufferDirect(), so the difference before and after is what one object costs. */
function billOf(view: View): Row[] {
  const { renderer } = view;
  const { render } = renderer.info;
  const draw = renderer.renderBufferDirect;
  const rows = new Map<string, Row>();
  renderer.renderBufferDirect = (...args) => {
    const { calls, triangles } = render;
    draw(...args);
    const name = args[4].name || 'other';
    let row = rows.get(name);
    if (!row) rows.set(name, (row = { name, drawCalls: 0, shadows: 0, triangles: 0 }));
    row.drawCalls += render.calls - calls;
    // Only what is drawn for the sun comes without a scene.
    if (!args[1]) row.shadows += render.calls - calls;
    row.triangles += render.triangles - triangles;
  };
  try {
    view.redraw();
  } finally {
    renderer.renderBufferDirect = draw;
  }
  return [...rows.values()].sort((a, b) => b.triangles - a.triangles);
}
