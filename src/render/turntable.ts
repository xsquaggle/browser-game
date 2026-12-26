import { Group, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { boundsOf } from '../models/bounds.ts';
import { block, ink } from '../models/kit.ts';
import { BAY, FITTINGS, STRIP_THICKNESS, STRIP_WIDTH } from '../models/measures.ts';
import { getModel } from '../models/registry.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { inks } from '../techart/style/inks.ts';
import { roomIn } from './camera/margins.ts';
import type { Margins } from './camera/margins.ts';
import { shiftLens } from './camera/pose.ts';
import { demoInput } from './demo.ts';
import { displays } from './displays.ts';
import type { Display, Put } from './displays.ts';
import { InstancePool } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { ModelBatch } from './model-batch.ts';
import { PegDrums } from './peg-drums.ts';
import { idleInput } from './motion.ts';
import { Stage } from './stage.ts';
import { FILLS, FILLS_NEAR, distanceNow, distanceTo, movesOf, roomFor } from './table-room.ts';
import type { Room } from './table-room.ts';

export interface TurntablePose {
  /** Degrees the model is turned. 0 shows its front, the +X face, turned a little. */
  turn: number;
  /** Degrees the camera looks down from. */
  tilt: number;
  /** Seconds into a steady run, for the animation. */
  seconds: number;
  /** Shows it upside down, as it hangs from the strip on the way home. */
  hanging?: boolean;
  /** Shows the far shape of a scenery model. */
  far?: boolean;
  /** On show: the moment, in seconds, at which a machine was switched off. Its pegs are out from then on. */
  off?: number | undefined;
  /** `day` is the light on the stage. `night` is backstage, where machines have their lamp on. */
  light?: 'day' | 'night';
}

/**
 * How the model room shows a model: a machine complete, with its peg drum and its lamp, and close to what the model
 * says in `firstLook`. Without it there is only the bare model, on which its author is judged.
 */
export interface OnShow {
  /** For what is two things in turn. The regulator at 0 is the crank that it was before. */
  working?: number | undefined;
}

/** The pegs of a machine on show. It works for six seconds and rests for two, so that one sees what they are for. */
const PEGS_ON_SHOW = [true, true, true, true, true, true, false, false];
/** Seconds that they take to sink into the drum when it is switched off. */
const SINKS = 0.2;
/** A hand on the crank is this much slower than an engine. */
const BY_HAND = 0.25;

/** Degrees from the +X axis, towards the audience, at which the camera stands. */
export const AROUND = 36;

/**
 * The turn that shows a hanging model from the side that `turn` shows of the standing one, and the other way round.
 * Turning a model over swaps its left and its right, and would show its back otherwise.
 */
export const turnedOver = (turn: number) => 180 - 2 * AROUND - turn;

const NOTHING: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
const LOOK: InstanceLook = { glow: 1, snow: 0, highlight: 0, seed: 0.5 };
/** The model that shows what snow does. */
const SNOWED = 'snow';

const UP = { x: 0, y: 1, z: 0 } as const;
/** Down is up for whoever is upside down. */
const plumb = (input: AnimationInput, hanging: boolean): AnimationInput => (hanging ? { ...input, hangs: UP, trails: UP } : input);

/** What a machine wears on show. */
interface Worn {
  drums: PegDrums;
  /** The drum knows no turned machines, so the table turns it. */
  table: Group;
  lamp: ModelBatch;
}

/** What a table is set up for. */
interface Table {
  room: Room;
  /** How far the model is raised, so that what a machine has below the strip clears the floor. */
  lift: number;
  hanging: boolean;
}

/** One model on its own, framed to fit and lit like the game. Also serves the gallery. */
export class Turntable {
  readonly stage = new Stage(400);
  readonly camera = new PerspectiveCamera(30, 1, 0.01, 1000);
  readonly #modelId: string;
  /** Null for a single model. */
  readonly #display: Display | null;
  /** What is drawn, by model. */
  readonly #batches = new Map<string, ModelBatch>();
  readonly #far: InstancePool | null = null;
  #table: Table;
  /** The same for the other way up, once it has been turned over. */
  #other: Table | null = null;
  readonly #strip: Mesh | null = null;
  readonly #worn: Worn | null = null;
  readonly #onShow: OnShow | null;

  constructor(modelId: string, onShow: OnShow | null = null) {
    this.#onShow = onShow;
    this.#modelId = modelId;
    this.#display = (onShow && displays[modelId]) || null;
    const model = this.#display ? null : getModel(modelId);
    if (model?.class === 'scenery') {
      this.#far = new InstancePool(this.stage.content, model.far, materialFor(model.parts[0].material).surface);
    }
    if (model?.class === 'machine') {
      // A bay of bare strip, to show what the machine stands over.
      const bay = ink(block(BAY, STRIP_THICKNESS, STRIP_WIDTH, { bevel: 0.01 }), 'paper');
      this.#strip = new Mesh(bay.translate(0, -STRIP_THICKNESS, 0), materialFor('solid').surface);
      this.#strip.matrixAutoUpdate = false;
      this.#strip.castShadow = this.#strip.receiveShadow = true;
      this.stage.backdrop.add(this.#strip);
      if (onShow) {
        const table = new Group();
        this.stage.content.add(table);
        this.#worn = { table, drums: new PegDrums(table), lamp: new ModelBatch(this.stage.content, 'work-lamp', null) };
      }
    }
    this.#table = this.#measure(this.#display?.firstLook?.hanging ?? false);
  }

  /** What hangs from somebody hangs the other way when the table is turned over, and takes another room. Nothing else does. */
  #turnTo(hanging: boolean): void {
    if (!this.#display?.firstLook?.hanging || this.#table.hanging === hanging) return;
    [this.#table, this.#other] = [this.#other ?? this.#measure(hanging), this.#table];
  }

  #measure(hanging: boolean): Table {
    const model = this.#display ? null : getModel(this.#modelId);
    const room = roomFor((seconds, put) => this.#show(plumb(this.#inputAt(seconds), hanging), -Infinity, put), {
      ...((this.#onShow && model?.firstLook) || this.#display),
      stands: model?.class === 'machine' || model?.class === 'scenery',
      worn: this.#worn ? cornersOfWorn() : model?.class === 'scenery' ? cornersOf(model.far) : (this.#display?.within ?? []),
    });
    const { low, high, reach } = room;
    // A single model keeps its height, unless it reaches below the floor.
    const lift = !model ? (this.#display?.over ?? 0) - low : model.class === 'scenery' ? 0 : Math.max(0, -boundsOf(model).min.y);
    this.stage.light.aimSun(new Vector3(0, (low + high) / 2 + lift, 0), Math.hypot(reach, (high - low) / 2) * 1.5);
    return { room, lift, hanging };
  }

  pose({ turn, tilt, seconds, hanging = false, far = false, light = 'day', off = Infinity }: TurntablePose, aspect: number, covered: Readonly<Margins> = NOTHING): void {
    const input = plumb(this.#inputAt(seconds, off), hanging);
    this.#turnTo(hanging);
    const { room, lift } = this.#table;
    const center = new Vector3(0, (room.low + room.high) / 2 + lift, 0);
    const turned = (turn * Math.PI) / 180;
    const place = new Matrix4().setPosition(0, hanging ? center.y * 2 - lift : lift, 0);
    if (hanging) place.multiply(new Matrix4().makeRotationZ(Math.PI));
    this.#wear(place, turned, input, Math.max(0, Math.min(1, 1 - (seconds - off) / SINKS)));
    place.premultiply(new Matrix4().makeRotationY(turned)).multiply(new Matrix4().setPosition(room.middleAt(this.#modelId, new Matrix4(), input).negate()));
    this.#strip?.matrix.copy(place);
    this.#switchTo(light, place, input.working);

    for (const batch of this.#batches.values()) batch.begin();
    this.#far?.begin();
    if (far && this.#far) this.#far.add(place, LOOK);
    // Snow slides off whatever is turned over.
    else this.#show(input, seconds - off, (model, at, own) => {
      this.#batchOf(model).add(at.clone().premultiply(place), own, { ...LOOK, snow: model === SNOWED && !hanging ? 1 : 0 });
    });
    for (const batch of this.#batches.values()) batch.end();
    this.#far?.end();

    const { camera } = this;
    const { width, height, x, y } = roomIn(covered);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const down = (tilt * Math.PI) / 180;
    const around = (AROUND * Math.PI) / 180;
    const near = this.#display?.near;
    const fills = half * (near ? FILLS_NEAR : FILLS);
    const free = [height * fills, aspect * width * fills] as const;
    const distance = near ? distanceNow(room, turned + around - Math.PI / 2, down, ...free) : distanceTo(room, hanging ? -down : down, ...free);
    camera.position
      .set(Math.cos(down) * Math.cos(around), Math.sin(down), Math.cos(down) * Math.sin(around))
      .multiplyScalar(distance)
      .add(center);
    camera.near = distance / 100;
    camera.far = distance * 20;
    camera.lookAt(center);
    shiftLens(camera, aspect, { x, y });
  }

  /** Everything that is on the table. `off` is for how many seconds it has been switched off. */
  #show(input: AnimationInput, off: number, put: Put): void {
    if (this.#display) this.#display.show(input, put, off);
    else put(this.#modelId, new Matrix4(), input);
  }

  #batchOf(model: string): ModelBatch {
    let batch = this.#batches.get(model);
    if (!batch) {
      batch = new ModelBatch(this.stage.content, model, movesOf(model), undefined, this.#onShow ? { without: (!this.#display && getModel(model).firstLook?.without) || [] } : undefined);
      batch.begin();
      this.#batches.set(model, batch);
    }
    return batch;
  }

  #inputAt(seconds: number, off = Infinity): AnimationInput {
    if (!this.#onShow) return demoInput(seconds);
    const input = demoInput(seconds, this.#worn ? PEGS_ON_SHOW : undefined, off);
    if (!this.#display && getModel(this.#modelId).firstLook?.still) return idleInput();
    const { working } = this.#onShow;
    return working === undefined ? input : { ...input, working, travel: input.travel * BY_HAND };
  }

  /** Puts on the drum and the lamp. `place` is that of the machine before the table turns, and `out` how far its pegs are out. */
  #wear(place: Matrix4, turned: number, { travel, working }: AnimationInput, out: number): void {
    if (!this.#worn) return;
    const { drums, table, lamp } = this.#worn;
    table.rotation.y = turned;
    drums.begin();
    drums.addOnShow(place, travel, PEGS_ON_SHOW.map((on) => (on ? out : 0)), working);
    drums.end();
    const { x, y, z } = FITTINGS['work-lamp'];
    const at = new Matrix4().makeRotationY(turned).multiply(place).multiply(new Matrix4().makeTranslation(x, y, z));
    lamp.begin();
    lamp.add(at, idleInput(), { ...LOOK, glow: working });
    lamp.end();
  }

  #switchTo(light: 'day' | 'night', place: Matrix4, working: number): void {
    const rig = this.stage.light;
    if (light === 'day') {
      this.stage.setFloor('lilac', inks.lilac.day[0]);
      rig.setDay();
      rig.setLamps([], [], 0, 1);
      return;
    }
    this.stage.setFloor('navy', inks.navy.night[1]);
    rig.setNight();
    // Only machines have a lamp. Everything else is seen by the light of the moon.
    const { x, y, z } = new Vector3().copy(FITTINGS['work-lamp']).applyMatrix4(place);
    const up = place.elements[5]! < 0;
    rig.setLamps(this.#strip ? [{ x, y, z, power: working, up }] : [], [], x - 50, 100);
  }

  /** Frees what this turntable put on the graphics card. The models themselves stay. */
  dispose(): void {
    for (const batch of this.#batches.values()) batch.dispose();
    this.#far?.dispose();
    this.#strip?.geometry.dispose();
    this.#worn?.drums.dispose();
    this.#worn?.lamp.dispose();
    this.stage.dispose();
  }
}

/** The corners of the drum and the lamp on a machine. */
function cornersOfWorn(): Vector3[] {
  return (['peg-drum', 'work-lamp'] as const).flatMap((id) => {
    const { min, max } = boundsOf(getModel(id));
    const { x, y, z } = FITTINGS[id];
    return [min.x, max.x].flatMap((a) => [min.y, max.y].flatMap((b) => [min.z, max.z].map((c) => new Vector3(a + x, b + y, c + z))));
  });
}

function cornersOf(geometry: BufferGeometry): Vector3[] {
  const corners = geometry.getAttribute('position');
  return Array.from({ length: corners.count }, (_, i) => new Vector3().fromBufferAttribute(corners, i));
}
