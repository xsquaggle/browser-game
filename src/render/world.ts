import { Matrix4, Vector3 } from 'three';
import type { Color } from 'three';
import { FITTINGS } from '../models/measures.ts';
import { getModel, modelIds } from '../models/registry.ts';
import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { Mood } from '../techart/moods.ts';
import { CALL_HEIGHT, CALL_POWER } from '../techart/style/light-rig.ts';
import type { Lamp } from '../techart/style/light-rig.ts';
import { findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import { Bell } from './bell.ts';
import type { Builder } from './builder.ts';
import { Crane } from './crane.ts';
import { Drive } from './drive.ts';
import type { Note } from './drive.ts';
import { Fittings } from './fittings.ts';
import { Fixtures } from './fixtures.ts';
import { HallLife } from './hall-life.ts';
import { Happenings } from './happenings.ts';
import type { InstanceLook } from './instance-pool.ts';
import { undersideOf } from './headroom.ts';
import type { Underside } from './headroom.ts';
import { lookOf } from './looks.ts';
import type { Look } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { JUMP, MachineMotions, idleInput, travelOf } from './motion.ts';
import type { Moment } from './motion.ts';
import { storeysOf } from './feelings.ts';
import { NIGHT, NightCarriage } from './night.ts';
import { Passengers, STACKED } from './passengers.ts';
import { PegDrums } from './peg-drums.ts';
import { PlacementPreview } from './preview.ts';
import type { Quality } from './quality.ts';
import { ShedLight, lampOver } from './shed-light.ts';
import { Sleepers } from './sleepers.ts';
import { NO_STAGING } from './staging.ts';
import type { Staging } from './staging.ts';
import { Stage } from './stage.ts';
import { Strips } from './strips.ts';
import type { MarkedPeg } from './strips.ts';
import { CARRIAGE, worksOf } from './works.ts';

/** Seconds that a new machine takes to drop into its bay, and to settle there. */
const DROP = 0.16;
const SETTLE = 0.45;
const DROP_HEIGHT = 1.6;

const LAMP = 'work-lamp';
const LAMP_AT = new Matrix4().makeTranslation(FITTINGS[LAMP].x, FITTINGS[LAMP].y, FITTINGS[LAMP].z);

/** From the middle of a machine this many metres before the train, its shadow just reaches the daylight. */
const LONGEST_SHADOW = 5.7;

/** A lamp warms up and dies down in this many steps, because each one lays out all light anew. */
const DIMMER = 12;

/** How brightly a machine in the crane's sling stands out from the wall behind it. */
const IN_SLING = 0.6;
const AT_REST = idleInput();
const matrix = new Matrix4();
const bulb = new Vector3();
const settle = new Matrix4();
const look: InstanceLook = { glow: 0, snow: 0, highlight: 0, seed: 0 };

/** One kind of machine, and every copy of it. */
interface Machines {
  look: Look;
  batch: ModelBatch;
  underside: Underside;
}

/** The factory, redrawn from the simulation state on every frame. */
export class World {
  readonly stage = new Stage(120);
  /** The peg whose land is lit up, unless the player points at another. */
  markedPeg: MarkedPeg | null = null;
  /** The bay that calls the player. */
  markedBay: Pick<Bay, 'strip' | 'run' | 'bay'> | null = null;
  /** The note of the melody that sounded last, for whatever moves with it. */
  note: Note = null;
  /** Whether the player looks at the works, and not out of the carriage or along with a moving camera. */
  watched = true;
  readonly #happenings = new Happenings(this.stage.content);
  readonly #strips = new Strips(this.stage.content, this.#happenings.falling);
  readonly #motions = new MachineMotions(this.#strips);
  readonly #machines = new Map<string, Machines>();
  readonly #fittings = new Fittings(this.stage.content, this.#strips);
  readonly #drums = new PegDrums(this.stage.content);
  readonly #lamps = modelIds().includes(LAMP) ? new ModelBatch(this.stage.content, LAMP, null) : null;
  readonly #fixtures = new Fixtures(this.stage.content);
  readonly #drive = new Drive(this.stage.content);
  readonly #night = new NightCarriage();
  /** Whether the scene that brings it has hung it up yet, or null while there is none. */
  #nightHung: boolean | null = null;
  readonly #bell = new Bell();
  readonly #passengers = new Passengers(this.stage.content);
  readonly #sleepers = new Sleepers(this.stage.content);
  readonly #light = new ShedLight(this.stage.light);
  readonly #hallLife = new HallLife();
  readonly #preview = new PlacementPreview(this.stage.content);
  readonly #crane = Crane.isThere ? new Crane(this.stage.content, (kind, at) => this.#showHanging(kind, at)) : null;
  readonly #cues: string[] = [];
  readonly #moment: Moment = { now: 0, passed: 0 };
  /** Where each machine stands, and for how many seconds it has. */
  readonly #standing = new Map<number, { at: string; seconds: number }>();
  #strip: ReadonlyState['strips'] | null = null;
  /** Cells that the belt had moved at the last frame. */
  #steps = Infinity;
  /** True while a scene has changed the light. */
  #staged = false;
  readonly #background: Color;

  constructor() {
    this.#background = this.stage.scene.background as Color;
    // The building brings a floor of its own.
    this.stage.backdrop.visible = !modelIds().includes('shed');
  }

  /** The passenger with this hat does something, such as saying a line. */
  act(hat: string, mood: Mood): void {
    if (!this.#sleepers.act(hat, mood)) this.#passengers.act(hat, mood);
  }

  /** Those who sit beside the lever look at the hand on it. Null once it lets go. */
  watch(grip: { x: number; z: number } | null): void {
    this.#passengers.watch(grip);
  }

  /** The sounds that have come due since the last call. */
  takeCues(): string[] {
    return [...this.#cues.splice(0), ...this.#bell.takeCues(), ...this.#fixtures.takeCues()];
  }

  /** A spot above the head of the passenger with this hat, or null if nobody wears it. */
  overHead(state: ReadonlyState, hat: string, eye: { x: number; y: number; z: number }): Vector3 | null {
    return this.#passengers.overHead(hat, worksOf(state), eye) ?? this.#sleepers.overHead(hat, this.#night);
  }

  setQuality(quality: Quality): void {
    this.#strips.setQuality(quality);
    this.#light.setQuality(quality);
  }

  /**
   * `alpha` is how far the frame lies between the last tick (0) and the next (1). `seconds` is
   * the real time since the last frame, `inside` 1 while the camera is in the carriage, and
   * `events` what the simulation has reported since then. `staging` is what a scene wants to look
   * different.
   */
  sync(real: ReadonlyState, alpha: number, eye: { x: number; y: number; z: number }, inside: number, builder: Builder, seconds: number, events: readonly SimEvent[], staging: Staging = NO_STAGING): void {
    const state = staging.state ?? real;
    // Drawn up to one tick behind the simulation, so that both ends of a move are known.
    const now = state.tick - 1 + alpha;
    this.#moment.passed = Math.max(0, now - this.#moment.now);
    this.#moment.now = now;

    // The ratchet clicks once per cell.
    const { steps } = state.strips[0]!;
    if (!state.locomotive && steps > this.#steps && this.#moment.passed <= JUMP) this.#cues.push('crank');
    this.#steps = steps;

    // Before anything else sets the light, so that no frame is drawn in the wrong one.
    if (this.#staged && !staging.light) this.#light.restore();
    this.#happenings.begin(state);
    this.#strips.sync(state, alpha, this.#moment, eye, this.#pointedPeg(state, builder) ?? this.markedPeg, events, staging);
    this.#drive.note = this.note;
    this.#drive.begin(state, worksOf(state), alpha, this.#moment, seconds, staging);
    this.#syncMachines(state, alpha, builder, seconds, staging);
    this.#drive.end(state);
    this.#fixtures.coin = this.#happenings.coinAt(now);
    this.#fixtures.sinceBell = this.#bell.sync(state, events, now / TICKS_PER_SECOND);
    this.#syncNight(state, builder, seconds, staging);
    this.#sleepers.sync(state, events, this.#night, this.#moment, seconds);
    this.#hallLife.sync(state.strips[0]!, this.#moment, seconds);
    this.#fixtures.sync(state, worksOf(state), alpha, this.#moment, inside, seconds, staging);
    this.#syncPassengers(real, alpha, eye, this.#told(events, staging), staging);
    this.#syncLight(staging);
    const { preview } = builder;
    this.#preview.sync(state, builder, seconds, {
      calling: this.markedBay && findBay(state, this.markedBay),
      held: preview !== null && builder.status.tool === 'place' && Crane.reaches(preview.bay) && this.#crane?.holdsOver(preview.bay, worksOf(state)) === true,
    });
    this.#happenings.end(state, alpha, this.#moment, events, staging);
  }

  #syncNight(state: ReadonlyState, builder: Builder, seconds: number, staging: Staging): void {
    const { hovered, selected, tool } = builder.status;
    const highlight = selected === 'night' ? 1 : hovered === 'night' && tool === 'hand' ? 0.6 : 0;
    this.#night.sync(state, builder.nightHeldAt, highlight, this.#moment.now, seconds, staging);
    if (staging.night?.hung && this.#nightHung === false) this.#sleepers.jolt();
    this.#nightHung = staging.night?.hung ?? null;
    this.#fixtures.night = this.#night.parts;
  }

  /** The middle of the night carriage's lower edge, which is its roof. Null while there is none. */
  get nightEdge(): Vector3 | null {
    const { place, hangs } = this.#night;
    return hangs ? new Vector3(place.x, place.y + NIGHT.roof, NIGHT.z + NIGHT.width / 2) : null;
  }

  /** True if the passengers have applauded the splice in the scene that is on. */
  #applauded = false;

  /** What the passengers have seen happen. In the scene, the splice comes later than in the rules. */
  #told(events: readonly SimEvent[], { splice }: Staging): readonly SimEvent[] {
    const now = splice?.applause === true && !this.#applauded;
    this.#applauded = splice?.applause ?? false;
    if (!splice) return events;
    const rest = events.filter(({ type }) => type !== 'spliced');
    return now ? [...rest, { type: 'spliced' }] : rest;
  }

  /** Upper carriages that had come down at the last frame. */
  #landed = 0;

  /** True if the carriage that has just been bought had come down at the last frame. */
  #set = false;
  /** The same for the mountains. */
  #stood = false;

  /** Who pointed out of the window at the last frame. */
  #pointing: string | null = null;

  /** True if the train was on its way at the last frame. */
  #travelled = false;

  #syncPassengers(real: ReadonlyState, alpha: number, eye: { x: number; y: number; z: number }, events: readonly SimEvent[], { state = real, train, newest, mountains, outside = false }: Staging): void {
    // Until the train stands in the next shed, they are who they were when it left. Their clock is always the game's own.
    const riding = train?.there ? state : real;
    const moment = { now: real.tick - 1 + alpha, passed: this.#moment.passed };
    const ridingOn = this.#travelled;
    this.#travelled = train !== undefined;
    const works = worksOf(state);
    const travel = travelOf(riding.strips[0]!, alpha);
    if (train?.landed === this.#landed + 1) this.#passengers.jolt(train.landed);
    this.#landed = train?.landed ?? 0;
    if (train?.points && train.points !== this.#pointing) this.#passengers.act(train.points, 'delight');
    this.#pointing = train?.points ?? null;
    if (!train) {
      const top = storeysOf(real) - 1;
      if (newest?.landed && !this.#set) this.#passengers.jolt(top);
      this.#set = newest?.landed ?? false;
      // So heavy that everybody hops.
      if (mountains?.landed && !this.#stood) for (let car = 0; car <= top; car++) this.#passengers.jolt(car);
      this.#stood = mountains?.landed ?? false;
      const carriages = newest && STACKED.map(({ x, y }, i) => ({ x, y: i === top ? y + newest.up : y }));
      this.#passengers.sync(riding, events, works, moment, travel, eye, carriages, { ridingOn });
      return;
    }
    const { min, max } = works.carriage;
    const [first] = train.cars;
    const { x, y } = first!;
    const moved = { ...works, stage: { ...works.stage, y: works.stage.y + y }, carriage: { min: { ...min, x: min.x + x, y: min.y + y }, max: { ...max, x: max.x + x, y: max.y + y } } };
    const carriages = train.cars.map((car, i) => ({ x: car.x - x, y: car.y - y + i * CARRIAGE.storey }));
    // While somebody looks out of the carriage, they all sit in it.
    const atWindows = outside && train.shades;
    this.#passengers.sync(riding, events, moved, moment, travel, eye, carriages, { ridingOn, atWindows });
  }

  #syncLight({ background, light }: Staging): void {
    this.stage.scene.background = background ?? this.#background;
    light?.(this.stage.light);
    this.#staged = light !== undefined;
  }

  #pointedPeg(state: ReadonlyState, { peg }: Builder): MarkedPeg | null {
    const machine = peg && state.machines.find(({ id }) => id === peg.machine);
    return machine ? { strip: machine.strip, peg: peg.peg } : null;
  }

  #syncMachines(state: ReadonlyState, alpha: number, builder: Builder, seconds: number, staging: Staging): void {
    const { outside, cleared, routes, lamps: staged = [] } = staging;
    const { hovered, selected, tool, kind: inHand } = builder.status;
    this.#noticeArrivals(state, seconds);
    this.#motions.sync(state);
    this.#fittings.begin(state, this.#moment, seconds);
    this.#drums.begin();
    this.#lamps?.begin();
    this.#strips.headroom.begin();
    const { stage } = worksOf(state);
    const marked = this.markedBay && findBay(state, this.markedBay);
    // There are never two cones at once, and a bay that calls goes first.
    const lamps: Lamp[] = staged.filter(({ calls }) => !calls || !marked);
    for (const { batch } of this.#machines.values()) batch.begin();
    const { preview } = builder;
    // Where the machine in hand would go, or else the bay that calls for it.
    const over = preview?.fits ? preview.bay : (marked ?? preview?.bay ?? null);
    if (this.#crane && !outside) {
      this.#crane.sync(state, worksOf(state), {
        kind: tool === 'place' ? inHand : null,
        // It brings what is bought. A machine that is moved never was in its sling.
        over: tool === 'place' && over && Crane.reaches(over) ? over : null,
        free: over === marked || preview?.fits === true,
        pointed: preview?.fits === true,
        away: staging !== NO_STAGING,
        watched: this.watched,
      }, seconds);
    }
    for (const machine of outside ? [] : state.machines) {
      const row = state.strips.findIndex((s) => s.id === machine.strip);
      const strip = state.strips[row];
      const bay = findBay(state, machine);
      if (!strip || !bay) continue;
      const { batch, underside, look: { strikeAt } } = this.#machinesOf(machine.kind);
      const hanging = this.#crane?.carries(machine.id);
      const moving = this.#motions.input(machine, strip, bay.place, state.tick, alpha, this.#moment, strikeAt);
      // It holds still until it stands.
      const input = hanging ? AT_REST : moving;
      moving.padded = this.#fittings.padding(machine.id);
      const { peg } = builder;
      look.glow = input.working;
      look.seed = input.phase;
      look.highlight = machine.id === selected || machine.id === builder.moved ? 1 : machine.id === hovered && tool === 'hand' && !peg ? 0.6 : hanging ? IN_SLING : 0;
      if (hanging) matrix.copy(hanging);
      else {
        matrix.copy(bay.matrix)
          .multiply(landing(this.#standing.get(machine.id)?.seconds ?? Infinity))
          .multiply(this.#fittings.jolt(machine.id, settle));
      }
      // Only the stage lies in the sun, and that comes from the left. Other machines would cast shadows that no one sees.
      const casts = bay.matrix.elements[13]! > stage.y - 1 && bay.matrix.elements[12]! > stage.train - LONGEST_SHADOW;
      batch.add(matrix, input, look, casts);
      this.#happenings.noticeMachine(machine.id, machine.kind, bay.matrix, input, seconds);
      this.#strips.headroom.add(row, strip, bay, underside, batch.poses, routes?.[row]);
      if (!cleared || machine.run !== 'stage') this.#fittings.add(machine, row, strip, bay, strikeAt, matrix, input, look, casts, routes?.[row]);
      const pointed = peg?.machine === machine.id ? peg.peg : null;
      this.#drums.add(machine, bay, matrix, travelOf(strip, alpha), seconds, input.working, pointed, casts);
      this.#lamps?.add(matrix.multiply(LAMP_AT), input, look, casts);
      if (!hanging) this.#drive.machine(machine, bay, input.working);
      if (bay !== marked && !hanging) lamps.push(lampOver(bay, Math.round(input.working * DIMMER) / DIMMER));
    }
    if (marked && !outside) lamps.push(callingLight(marked));
    for (const { batch } of this.#machines.values()) batch.end();
    this.#fittings.end();
    this.#drums.end(state.machines);
    this.#lamps?.end();
    this.#strips.headroom.end();
    this.#light.sync(worksOf(state), lamps);
  }

  /** A machine that has just been put down drops into place. */
  #noticeArrivals(state: ReadonlyState, seconds: number): void {
    // Everything in a loaded save has long been standing.
    const loaded = state.strips !== this.#strip;
    this.#strip = state.strips;
    const gone = new Set(this.#standing.keys());
    let landed = false;
    for (const { id, kind, strip, run, bay } of state.machines) {
      gone.delete(id);
      const at = `${strip}/${run}/${bay}`;
      const before = this.#standing.get(id);
      if (before?.at === at && !loaded) {
        landed ||= before.seconds < DROP && before.seconds + seconds >= DROP;
        before.seconds += seconds;
        continue;
      }
      this.#standing.set(id, { at, seconds: loaded ? Infinity : seconds });
      if (loaded || !this.#crane || !Crane.reaches({ strip, run })) continue;
      // The crane brings it, and it settles once it is down.
      this.#standing.get(id)!.seconds = DROP - this.#crane.lower(id, kind, findBay(state, { strip, run, bay })!, worksOf(state));
      this.#cues.push('crane');
    }
    for (const id of gone) this.#standing.delete(id);
    // Two that change places land together, with one thud.
    if (landed) this.#cues.push('place');
  }

  /** A machine in the crane's sling: still, dark, and with every peg in. */
  #showHanging(kind: string, at: Matrix4): void {
    look.glow = 0;
    look.highlight = IN_SLING;
    look.seed = 0.5;
    this.#machinesOf(kind).batch.add(at, AT_REST, look, false);
    this.#drums.addNew(at);
    this.#lamps?.add(matrix.copy(at).multiply(LAMP_AT), AT_REST, look, false);
  }

  #machinesOf(kind: string): Machines {
    let machines = this.#machines.get(kind);
    if (!machines) {
      const looks = lookOf(kind);
      const animation = looks.animation === null ? null : getAnimation(looks.animation);
      machines = {
        look: looks,
        batch: new ModelBatch(this.stage.content, looks.model, animation),
        underside: undersideOf(getModel(looks.model).parts, (part) => animation?.[part] !== undefined),
      };
      this.#machines.set(kind, machines);
      machines.batch.begin();
    }
    return machines;
  }
}

/** Stands behind the whole bay, in place of the lamp of a machine there. */
function callingLight(bay: Bay): Lamp {
  const { x, y } = bulb.setFromMatrixPosition(bay.matrix);
  return { x, y: y + (bay.hanging ? -CALL_HEIGHT : CALL_HEIGHT), z: 0, power: CALL_POWER, up: bay.hanging, calls: true };
}

/** How a machine that was put down `seconds` ago differs from one that stands. */
function landing(seconds: number): Matrix4 {
  if (seconds >= DROP + SETTLE) return settle.identity();
  if (seconds < DROP) return settle.makeTranslation(0, DROP_HEIGHT * (1 - (Math.max(0, seconds) / DROP) ** 2), 0);
  const t = (seconds - DROP) / SETTLE;
  const squash = 0.12 * Math.cos(t * Math.PI * 3) * (1 - t) ** 2;
  return settle.makeScale(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
}
