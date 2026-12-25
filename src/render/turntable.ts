import { Box3, Group, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { boundsOf } from '../models/bounds.ts';
import { block, ink } from '../models/kit.ts';
import { BAY, FITTINGS, STRIP_THICKNESS, STRIP_WIDTH } from '../models/measures.ts';
import { getModel } from '../models/registry.ts';
import type { Model } from '../models/types.ts';
import { getAnimation } from '../techart/animation.ts';
import type { Animation, AnimationInput } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { inks } from '../techart/style/inks.ts';
import { roomIn } from './camera/margins.ts';
import type { Margins } from './camera/margins.ts';
import { shiftLens } from './camera/pose.ts';
import { demoInput } from './demo.ts';
import { InstancePool } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { lookForModel } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { PegDrums } from './peg-drums.ts';
import { idleInput } from './motion.ts';
import { Rig } from './rig.ts';
import { Stage } from './stage.ts';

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

/** What a machine wears on show. */
interface Worn {
  drums: PegDrums;
  /** The drum knows no turned machines, so the table turns it. */
  table: Group;
  lamp: ModelBatch;
}

/** One model on its own, framed to fit and lit like the game. Also serves the gallery. */
export class Turntable {
  readonly stage = new Stage(400);
  readonly camera = new PerspectiveCamera(30, 1, 0.01, 1000);
  readonly #batch: ModelBatch;
  readonly #far: InstancePool | null = null;
  readonly #room: Room;
  readonly #strip: Mesh | null = null;
  readonly #worn: Worn | null = null;
  readonly #onShow: OnShow | null;
  readonly #snowed: boolean;
  /** How far the model is raised, so that what a machine has below the strip clears the floor. */
  readonly #lift: number;

  constructor(modelId: string, onShow: OnShow | null = null) {
    const model = getModel(modelId);
    this.#onShow = onShow;
    this.#snowed = modelId === SNOWED;
    const { animation } = lookForModel(modelId);
    const moves = animation === null ? null : getAnimation(animation);
    this.#batch = new ModelBatch(this.stage.content, modelId, moves, undefined, onShow ? { without: model.firstLook?.without ?? [] } : undefined);
    this.#lift = model.class === 'scenery' ? 0 : Math.max(0, -boundsOf(model).min.y);

    if (model.class === 'scenery') {
      this.#far = new InstancePool(this.stage.content, model.far, materialFor(model.parts[0].material).surface);
    }
    if (model.class === 'machine') {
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
    this.#room = roomFor(model, moves, (seconds) => this.#inputAt(seconds), onShow !== null);
    const { low, high, reach } = this.#room;
    this.stage.light.aimSun(new Vector3(0, (low + high) / 2 + this.#lift, 0), Math.hypot(reach, (high - low) / 2) * 1.5);
  }

  pose({ turn, tilt, seconds, hanging = false, far = false, light = 'day', off = Infinity }: TurntablePose, aspect: number, covered: Readonly<Margins> = NOTHING): void {
    const input = this.#inputAt(seconds, off);
    const { low, high } = this.#room;
    const center = new Vector3(0, (low + high) / 2 + this.#lift, 0);
    const turned = (turn * Math.PI) / 180;
    const place = new Matrix4().setPosition(0, hanging ? center.y * 2 - this.#lift : this.#lift, 0);
    if (hanging) place.multiply(new Matrix4().makeRotationZ(Math.PI));
    this.#wear(place, turned, input, Math.max(0, Math.min(1, 1 - (seconds - off) / SINKS)));
    place.premultiply(new Matrix4().makeRotationY(turned)).multiply(new Matrix4().setPosition(this.#room.middleAt(input).negate()));
    this.#strip?.matrix.copy(place);
    this.#switchTo(light, place, input.working);

    this.#batch.begin();
    this.#far?.begin();
    if (far && this.#far) this.#far.add(place, LOOK);
    // Snow slides off whatever is turned over.
    else this.#batch.add(place, input, { ...LOOK, snow: this.#snowed && !hanging ? 1 : 0 });
    this.#batch.end();
    this.#far?.end();

    const { camera } = this;
    const { width, height, x, y } = roomIn(covered);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const down = (tilt * Math.PI) / 180;
    const distance = distanceTo(this.#room, hanging ? -down : down, half * height * FILLS, half * aspect * width * FILLS);
    const around = (AROUND * Math.PI) / 180;
    camera.position
      .set(Math.cos(down) * Math.cos(around), Math.sin(down), Math.cos(down) * Math.sin(around))
      .multiplyScalar(distance)
      .add(center);
    camera.near = distance / 100;
    camera.far = distance * 20;
    camera.lookAt(center);
    shiftLens(camera, aspect, { x, y });
  }

  #inputAt(seconds: number, off = Infinity): AnimationInput {
    if (!this.#onShow) return demoInput(seconds);
    const input = this.#worn ? demoInput(seconds, PEGS_ON_SHOW, off) : demoInput(seconds);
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
    this.#batch.dispose();
    this.#far?.dispose();
    this.#strip?.geometry.dispose();
    this.#worn?.drums.dispose();
    this.#worn?.lamp.dispose();
    this.stage.dispose();
  }
}

/** How much of the free part of the picture a model fills. */
const FILLS = 0.88;
/** Moments of the demonstration, in seconds, from which one sees how far everything moves. `amount` goes up in four. */
const MOMENTS = Array.from({ length: 14 }, (_, i) => i * 0.31);
/** How far around a model the parts beside it still belong in the picture, as a share of its height. */
const NEAR = 0.25;
/** A model is measured in so many slices, one over the other. */
const SLICES = 16;

/** The room that a model takes while it turns. */
interface Room {
  low: number;
  high: number;
  /** How far anything gets from the axis that it turns around. */
  reach: number;
  /** The same for each slice from `low` to `high`. */
  reaches: readonly number[];
  /** What is over the middle of the table, in the model's own space. */
  middleAt(input: AnimationInput): Vector3;
}

/**
 * Machines and scenery turn around the spot they stand on. The pieces of the house share one origin, at the left end of
 * the stage, and most of them are far from it, so a fixture turns around its own middle, and so does a fitting, which has
 * the origin of its machine. On show, a model may name a part that the table goes along with, and others that do not count.
 */
function roomFor(model: Model, animation: Animation | null, inputAt: (seconds: number) => AnimationInput, onShow: boolean): Room {
  const { follow, beside = [], without = [] } = (onShow && model.firstLook) || {};
  const rig = new Rig(model.parts, animation);
  const followed = rig.poses[model.parts.findIndex(({ name }) => name === follow)];
  const home = new Vector3();
  const travelled = (input: AnimationInput) => {
    if (!followed) return new Vector3();
    rig.pose(new Matrix4(), input);
    return new Vector3().setFromMatrixPosition(followed).sub(home);
  };
  home.copy(travelled(inputAt(0)));

  const spot = new Vector3();
  const visit = (see: (spot: Vector3, isBeside: boolean) => void) => {
    for (const seconds of animation ? MOMENTS : [0]) {
      const input = inputAt(seconds);
      const gone = travelled(input);
      rig.pose(new Matrix4(), input);
      for (const [i, { name, geometry }] of model.parts.entries()) {
        if (without.includes(name)) continue;
        const isBeside = beside.includes(name);
        const corners = geometry.getAttribute('position');
        for (let v = 0; v < corners.count; v++) see(spot.fromBufferAttribute(corners, v).applyMatrix4(rig.poses[i]!).sub(gone), isBeside);
      }
    }
    if (onShow && model.class === 'machine') for (const corner of cornersOfWorn()) see(spot.copy(corner), false);
    if (model.class === 'scenery') {
      const corners = model.far.getAttribute('position');
      for (let v = 0; v < corners.count; v++) see(spot.fromBufferAttribute(corners, v), false);
    }
  };
  const box = new Box3();
  visit((at, isBeside) => isBeside || box.expandByPoint(at));
  const stands = model.class === 'machine' || model.class === 'scenery';
  const axis = stands ? new Vector3() : box.getCenter(new Vector3()).setY(0);
  // What stands close to the rest is seen with it, such as the table under the roll, but not the column under that.
  const near = beside.length ? box.clone().expandByScalar((box.max.y - box.min.y) * NEAR) : box;
  if (beside.length) visit((at, isBeside) => isBeside && near.containsPoint(at) && box.expandByPoint(at));
  const [low, high] = [box.min.y, box.max.y];
  const reaches = Array<number>(SLICES).fill(0);
  visit((at) => {
    if (!box.containsPoint(at)) return;
    const slice = Math.min(SLICES - 1, Math.floor(((at.y - low) / (high - low || 1)) * SLICES));
    reaches[slice] = Math.max(reaches[slice]!, Math.hypot(at.x - axis.x, at.z - axis.z));
  });
  return { low, high, reach: Math.max(...reaches), reaches, middleAt: (input) => travelled(input).add(axis) };
}

/** The corners of the drum and the lamp on a machine. */
function cornersOfWorn(): Vector3[] {
  return (['peg-drum', 'work-lamp'] as const).flatMap((id) => {
    const { min, max } = boundsOf(getModel(id));
    const { x, y, z } = FITTINGS[id];
    return [min.x, max.x].flatMap((a) => [min.y, max.y].flatMap((b) => [min.z, max.z].map((c) => new Vector3(a + x, b + y, c + z))));
  });
}

/**
 * How far away the camera has to be to see all of a model, whichever way it is turned. `down` is the angle from which it
 * looks, and `up` and `across` are the tangents of half the angles that it sees.
 */
function distanceTo({ low, high, reaches }: Room, down: number, up: number, across: number): number {
  const [cos, sin] = [Math.cos(down), Math.sin(down)];
  let distance = 0;
  for (const [i, reach] of reaches.entries()) {
    for (const slice of [i, i + 1]) {
      const y = (high - low) * (slice / SLICES - 0.5);
      for (let angle = 0; angle <= Math.PI; angle += Math.PI / 12) {
        const [near, side] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
        const towards = near * cos + y * sin;
        distance = Math.max(distance, towards + Math.abs(y * cos - near * sin) / up, towards + side / across);
      }
    }
  }
  return distance;
}
