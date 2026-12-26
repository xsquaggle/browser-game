import { PerspectiveCamera, Vector3 } from 'three';
import type { Camera, WebGLRenderer } from 'three';
import { FITTINGS } from '../models/measures.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import type { Mood } from '../techart/moods.ts';
import { findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import { Builder } from './builder.ts';
import type { BuildLink } from './builder.ts';
import { CameraDirector } from './camera/director.ts';
import type { Margins } from './camera/margins.ts';
import { Controls } from './controls.ts';
import type { Note } from './drive.ts';
import { hasMoved } from './feelings.ts';
import { crank, regulator, turnOn } from './handles.ts';
import { travelOf } from './motion.ts';
import type { Chosen } from './night.ts';
import { Governor, QUALITY } from './quality.ts';
import type { Detail } from './quality.ts';
import { createRenderer, fitToCanvas } from './renderer.ts';
import { shears } from './scenes/ending/by-hand.ts';
import { splicerLever } from './scenes/splice/by-hand.ts';
import { CarriageArrival } from './scenes/arrivals/carriage.ts';
import { MountainsArrival } from './scenes/arrivals/mountains.ts';
import { StationArrival } from './scenes/arrivals/station.ts';
import { UndercroftArrival } from './scenes/arrivals/undercroft.ts';
import { Crossing } from './scenes/ending/crossing.ts';
import { Braking, Silence } from './scenes/ending/silence.ts';
import { Scenes } from './scenes/scenes.ts';
import { Splice } from './scenes/splice/splice.ts';
import type { EndingStatus } from './scenes/scenes.ts';
import type { Stage } from './stage.ts';
import { NO_STAGING } from './staging.ts';
import type { Staging } from './staging.ts';
import { Turntable } from './turntable.ts';
import type { OnShow, TurntablePose } from './turntable.ts';
import { baySpot, crankSpot, landSpot } from './spots.ts';
import { stationTop } from './station.ts';
import { viewpoints } from './viewpoints.ts';
import type { ViewpointName } from './viewpoints.ts';
import { warmUp } from './warm-up.ts';
import { World } from './world.ts';
import { CARRIAGE, worksOf } from './works.ts';

/** A spot on the page in pixels. `visible` is false while it is off the canvas or behind the camera. */
export interface PageSpot {
  x: number;
  y: number;
  visible: boolean;
}

/** Everything drawn on the canvas: the world, or one model on the turntable. */
export class View {
  readonly renderer: WebGLRenderer;
  readonly director: CameraDirector;
  /** The player's tools. The interface chooses machines through this. */
  readonly builder: Builder;
  readonly controls: Controls;
  /** The big moments, which play by themselves. */
  readonly scenes: Scenes;
  readonly #world = new World();
  readonly #camera = new PerspectiveCamera(40, 1, 0.1, 3000);
  #turntable: Turntable | null = null;
  #viewpoint: ViewpointName | null = null;
  /** Seconds since the world was last brought up to date. */
  #passed = 0;
  /** Whether the crank is out of the player's hands. */
  #childTurns = false;
  #state: ReadonlyState | null = null;
  #alpha = 1;
  #staging: Staging = NO_STAGING;
  readonly #link: BuildLink;
  readonly #cues: string[] = [];
  #margins: Readonly<Margins> = { top: 0, right: 0, bottom: 0, left: 0 };
  readonly #governor = new Governor();
  #detail: Detail | 'auto' = 'auto';
  #quality = QUALITY.high;
  #warmUp: Generator<void> | null = null;

  constructor(canvas: HTMLCanvasElement, link: BuildLink) {
    this.renderer = createRenderer(canvas);
    this.director = new CameraDirector(this.#camera);
    this.director.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.builder = new Builder(link);
    this.#link = link;
    const handles = [crank(link), regulator(link, () => this.#cues.push('lever')), splicerLever(link), shears(link)];
    this.controls = new Controls(canvas, this.#camera, this.director, this.builder, handles);
    this.scenes = new Scenes(this.#world.stage.content, this.director, [new Splice(), new Braking(), new Silence(), new Crossing(), new UndercroftArrival(), new CarriageArrival(), new MountainsArrival(), new StationArrival()]);
  }

  /** The viewpoints from which there is something to see. The underside is not there before anything hangs. */
  viewpoints(state: ReadonlyState): ViewpointName[] {
    return (Object.keys(viewpoints) as ViewpointName[]).filter((name) => viewpoints[name](state, worksOf(state), this.#aspect()));
  }

  /** Holds a named viewpoint until the player moves the camera. */
  lookFrom(name: ViewpointName): void {
    this.#leaveTurntable();
    this.#viewpoint = name;
  }

  /**
   * Swaps the world for a single model, also while the game runs. showWorld() and lookFrom() swap
   * it back. Until then mouse and keyboard do not reach the works. With `onShow` it is as the model room shows it.
   */
  showModel(modelId: string, onShow: OnShow | null = null): (pose: TurntablePose) => void {
    this.#leaveTurntable();
    const turntable = new Turntable(modelId, onShow);
    this.#turntable = turntable;
    this.controls.suspended = true;
    return (pose) => {
      fitToCanvas(this.renderer, this.#quality.pixelRatio);
      turntable.pose(pose, this.#aspect(), this.#covered());
    };
  }

  showWorld(): void {
    this.#leaveTurntable();
  }

  /**
   * How much work goes into the picture. `auto` starts high and takes away only what this computer
   * cannot keep up with.
   */
  setDetail(detail: Detail | 'auto'): void {
    this.#detail = detail;
    this.#use(detail === 'auto' ? this.#governor.detail : detail);
  }

  /** What is drawn now, whether chosen or found. */
  get detail(): Detail {
    return (Object.keys(QUALITY) as Detail[]).find((name) => QUALITY[name] === this.#quality)!;
  }

  /** Gets a little more ready of what the player has yet to see. Call it on every frame. True once there is nothing left. */
  warmUp(): boolean {
    this.#warmUp ??= warmUp(this.renderer, this.#world, this.#camera);
    return this.#warmUp.next().done === true;
  }

  /** Call once per frame that is really shown, with the seconds since the last, for `auto`. */
  pace(seconds: number): void {
    const found = this.#governor.frame(seconds);
    if (this.#detail === 'auto') this.#use(found);
  }

  /**
   * How much of the canvas something covers along each edge, in pixels of the page. The works are
   * fitted into what is left, and glide there when it changes. So is a model on the turntable.
   * Only for what stays: a pop-up that is gone in a moment should not move the picture.
   */
  setMargins(margins: Readonly<Margins>): void {
    this.#margins = { ...margins };
  }

  /**
   * Lights up every section of a strip that a peg stands for, to show that pegs belong to the land
   * and not to the machine. Null puts it out. Pointing at a peg in the shed does the same.
   */
  markPeg(strip: string, peg: number | null): void {
    this.#world.markedPeg = peg === null ? null : { strip, peg };
  }

  /** Tells whatever moves with the melody which note sounded last. Null while there is none. */
  set note(note: Note) {
    this.#world.note = note;
  }

  /** Puts one bay in the spotlight, for a machine that the player should place there. */
  markBay(bay: Pick<Bay, 'strip' | 'run' | 'bay'> | null): void {
    this.#world.markedBay = bay;
    this.controls.offering = bay !== null;
  }

  /** The passenger with this hat does something. Call it with the `voice` and `mood` of whatever is said. */
  act(voice: string, mood: Mood): void {
    this.#world.act(voice, mood);
  }

  /** The middle of a machine's peg drum, or of the night carriage's lower edge. Null if there is no such machine. */
  machineOnScreen(machineId: Chosen): PageSpot | null {
    if (machineId === 'night') {
      const edge = this.#world.nightEdge;
      return edge && this.#spot(edge);
    }
    const machine = this.#state?.machines.find(({ id }) => id === machineId);
    const bay = machine && findBay(this.#state!, machine);
    return bay ? this.#spot(new Vector3().copy(FITTINGS['peg-drum']).applyMatrix4(bay.matrix)) : null;
  }

  /**
   * Where a line hangs that a passenger with this hat says. In the carriage that is over their head,
   * and `visible` is false if they sit outside the picture. Out in the shed it is over the roof of the
   * highest carriage.
   */
  speakerOnScreen(voice: string): PageSpot | null {
    if (!this.#state) return null;
    if (this.director.mode === 'carriage') {
      const head = this.#world.overHead(this.#state, voice, this.#camera.position);
      if (head) return this.#spot(head);
    }
    const { carriage: { min, max }, roof } = worksOf(this.#state);
    return this.#spot(new Vector3((min.x + max.x) / 2, roof + 0.3, CARRIAGE.z));
  }

  /** The middle of the station's top, wherever the belt has carried it. Null before its first part. */
  stationOnScreen(): PageSpot | null {
    const strip = this.#state?.strips[0];
    return this.#spotOf(strip ? stationTop(strip, this.#alpha) : null);
  }

  /** The land that goes past a place, in cells from the beginning of the strip, about as high as a hill. The middle of a cell is at .5. */
  placeOnScreen(strip: string, place: number): PageSpot | null {
    const on = this.#state?.strips.find(({ id }) => id === strip);
    return this.#spotOf(on ? landSpot(on, place) : null);
  }

  /** The cell in a slot, about as high as a hill, wherever the belt has carried it. */
  cellOnScreen(strip: string, slot: number): PageSpot | null {
    const on = this.#state?.strips.find(({ id }) => id === strip);
    // Land counts backwards along the strip.
    return this.#spotOf(on ? landSpot(on, travelOf(on, this.#alpha) - slot + 0.5) : null);
  }

  /** The middle of a bay, whether or not a machine stands there. */
  bayOnScreen(bay: { strip: string; run: string; bay: number }): PageSpot | null {
    return this.#spotOf(this.#state && baySpot(this.#state, bay));
  }

  /** The knob of the crank. Null once the locomotive has taken over. */
  crankOnScreen(): PageSpot | null {
    return this.#spotOf(this.#state && crankSpot(this.#state, worksOf(this.#state), this.#alpha));
  }

  /**
   * Draws a frame. `alpha` is how far it lies between the last tick (0) and the next (1).
   * `seconds` is the real time since the last frame, for the camera and the tools, and `events`
   * are what has happened since then. Hand over each of them once, or things vanish and do not fall.
   */
  render(state: ReadonlyState, alpha: number, seconds: number, events: readonly SimEvent[] = []): void {
    this.prepare(state, alpha, seconds, events);
    this.redraw();
  }

  /** Everything that a frame needs before it is drawn. The part of a frame that our code spends. */
  prepare(state: ReadonlyState, alpha: number, seconds: number, events: readonly SimEvent[] = []): void {
    fitToCanvas(this.renderer, this.#quality.pixelRatio);
    if (this.#turntable) return;
    this.advance(state, seconds, alpha);
    this.#world.watched = this.director.mode === 'shed';
    this.#world.watch(this.controls.grip);
    this.#world.sync(state, alpha, this.#camera.position, this.director.inside, this.builder, this.#passed, events, this.#staging);
    this.#passed = 0;
  }

  /** Moves the scenes, the camera and the tools on without drawing. */
  advance(state: ReadonlyState, seconds: number, alpha = 1): void {
    this.#passed += seconds;
    // A loaded save is another object.
    if (state.strips !== this.#state?.strips) {
      this.director.free.startOver();
      // A game in which nothing has moved yet starts on the bench, in front of the crank.
      if (hasMoved(state)) this.director.startInShed();
      else this.director.startInCarriage();
      this.#childTurns = false;
    }
    this.#state = state;
    this.#alpha = alpha;
    this.director.free.setMargins(this.#covered());
    const works = worksOf(state);
    const held = this.#viewpoint && viewpoints[this.#viewpoint](state, works, this.#aspect());
    if (held) this.director.hold(held);
    this.#viewpoint = null;
    this.controls.update(state, works, seconds);
    // Out in the shed the player needs both hands. The child by the window takes over, and keeps at it.
    if (hasMoved(state) && this.director.mode !== 'carriage') this.#childTurns = true;
    if (this.#childTurns) turnOn(state, this.#link);
    this.#staging = this.scenes.update(state, works, alpha, this.#aspect());
    this.director.update(this.#staging.works ?? works, this.#aspect(), seconds);
  }

  /** Draws what is already set up once more. */
  redraw(): void {
    this.stage.light.use(this.renderer.domElement.height);
    this.renderer.render(this.stage.scene, this.#activeCamera());
  }

  /**
   * Where sound is heard from. `inside` is 1 in the carriage and 0 out in the shed. In some scenes,
   * `rolling` says how far something has rolled by itself, `outdoors` is 1 under the open sky, and
   * `still` is true while the works stand in the picture alone.
   */
  listener(): { inside: number; position: Vector3; right: Vector3 } & Scenes['sound'] {
    const right = new Vector3().setFromMatrixColumn(this.#camera.matrixWorld, 0);
    return { inside: this.director.inside, position: this.#camera.position, right, ...this.scenes.sound };
  }

  /** What the last scene asks of the interface. Null outside of it. */
  get ending(): EndingStatus | null {
    return this.scenes.ending;
  }

  /** True while a scene has the whole picture to itself, and all paper should be off it. */
  get bare(): boolean {
    return this.scenes.bare;
  }

  /** Goes straight to the arrival card. False if it is too early for that. */
  skipEnding(): boolean {
    return this.scenes.skip();
  }

  /** The sounds that have come due since the last call, by the name of their cue. */
  takeCues(): string[] {
    return [...this.#cues.splice(0), ...this.#world.takeCues(), ...this.scenes.takeCues()];
  }

  /** Where a point of the world is on the page, in pixels. */
  toScreen(point: Vector3): { x: number; y: number } {
    const { left, top, width, height } = this.renderer.domElement.getBoundingClientRect();
    const { x, y } = point.clone().project(this.#camera);
    return { x: left + ((x + 1) / 2) * width, y: top + ((1 - y) / 2) * height };
  }

  #spotOf(point: Vector3 | null): PageSpot | null {
    return point && this.#spot(point);
  }

  #spot(point: Vector3): PageSpot {
    const { x, y, z } = point.clone().project(this.#camera);
    return { ...this.toScreen(point), visible: !this.#turntable && Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 1 };
  }

  #use(detail: Detail): void {
    if (this.#quality === QUALITY[detail]) return;
    this.#quality = QUALITY[detail];
    this.#world.setQuality(this.#quality);
  }

  /** The margins as shares of the canvas. */
  #covered(): Margins {
    const { clientWidth, clientHeight } = this.renderer.domElement;
    const { top, right, bottom, left } = this.#margins;
    return { top: top / clientHeight, right: right / clientWidth, bottom: bottom / clientHeight, left: left / clientWidth };
  }

  /** The stage on screen now. */
  get stage(): Stage {
    return (this.#turntable ?? this.#world).stage;
  }

  #leaveTurntable(): void {
    this.#turntable?.dispose();
    this.#turntable = null;
    this.controls.suspended = false;
  }

  #activeCamera(): Camera {
    return this.#turntable?.camera ?? this.#camera;
  }

  #aspect(): number {
    const { width, height } = this.renderer.domElement;
    return width / height;
  }
}
