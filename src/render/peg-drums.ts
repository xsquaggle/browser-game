import { Matrix4, Plane, Vector3 } from 'three';
import type { Object3D, Ray } from 'three';
import { restMatrix } from '../models/bounds.ts';
import { FITTINGS } from '../models/measures.ts';
import { getModel, modelIds } from '../models/registry.ts';
import { CELLS_PER_SECTION } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import { findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import { InstancePool } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { smooth } from './camera/pose.ts';

const MODEL = 'peg-drum';
const PEGS = 8;
const STEP = (Math.PI * 2) / PEGS;
/** How far a peg that is off sinks into the drum, in metres, and how flat it gets, or its head would still show in the hole. */
const SUNK = 0.12;
const FLAT = 0.25;
/** The share of a section during which the drum clicks on to its next peg. */
const CLICK = 0.12;

/** How far the pegs of a new machine are out. */
const ALL_IN: readonly number[] = Array<number>(PEGS).fill(1);

const matrix = new Matrix4();
const turned = new Matrix4();
const flattened = new Matrix4();
const look: InstanceLook = { glow: 0, snow: 0, highlight: 0, seed: 0 };

/** How far the drums have turned, in pegs. They hold still and click on once per section. */
function turnAt(travel: number, place: number): number {
  const sections = (travel - place) / CELLS_PER_SECTION;
  const whole = Math.floor(sections);
  return whole + smooth((sections - whole - (1 - CLICK)) / CLICK);
}

/** The middle of a machine's drum in the world. The drum stands upright on hanging runs too. */
export function drumAt(machine: Matrix4, at: Vector3): Vector3 {
  const { x, y, z } = FITTINGS[MODEL];
  return at.set(x, y, z).applyMatrix4(machine);
}

/**
 * Draws the drum on every machine, all drums in one draw call and all pegs in another. Seen
 * from the front the drum turns like a clock, so the next peg waits on the left of the top one.
 */
export class PegDrums {
  readonly #parts: { name: string; pool: InstancePool; rest: Matrix4 }[] = [];
  /** How far each peg is out, 0 to 1, by machine. Eases, so that a click is seen to act. */
  readonly #out = new Map<number, number[]>();
  readonly #at = new Vector3();

  constructor(parent: Object3D) {
    if (!modelIds().includes(MODEL)) return;
    for (const part of getModel(MODEL).parts) {
      const pool = new InstancePool(parent, part.geometry, materialFor(part.material).surface, part.castsShadow !== false);
      pool.name = MODEL;
      this.#parts.push({ name: part.name, pool, rest: restMatrix(part) });
    }
  }

  begin(): void {
    for (const { pool } of this.#parts) pool.begin();
  }

  /** `at` is where the machine is drawn, `seconds` the time since the last frame, and `casts` whether the sun reaches it. */
  add(machine: DeepReadonly<Machine>, bay: Bay, at: Matrix4, travel: number, seconds: number, working: number, pointed: number | null, casts: boolean): void {
    let out = this.#out.get(machine.id);
    if (!out) this.#out.set(machine.id, (out = machine.pegs.map((on) => (on ? 1 : 0))));
    for (const [peg, on] of machine.pegs.entries()) out[peg]! += ((on ? 1 : 0) - out[peg]!) * (1 - Math.exp(-seconds * 14));
    this.#draw(at, turnAt(travel, bay.place), out, working, pointed, casts);
  }

  /** The drum of a machine that is not at work yet, such as one that hangs from the crane. */
  addNew(at: Matrix4): void {
    this.#draw(at, 0, ALL_IN, 0, null, false);
  }

  /** The drum of a machine on the turntable. `out` says how far each peg is out, 0 to 1. */
  addOnShow(at: Matrix4, travel: number, out: readonly number[], working: number): void {
    this.#draw(at, turnAt(travel, 0), out, working, null, true);
  }

  #draw(at: Matrix4, turn: number, out: readonly number[], working: number, pointed: number | null, casts: boolean): void {
    drumAt(at, this.#at);
    look.glow = working;
    for (const { name, pool, rest } of this.#parts) {
      if (name !== 'peg') {
        look.highlight = 0;
        matrix.makeTranslation(this.#at);
        if (name === 'drum') matrix.multiply(turned.makeRotationZ(-turn * STEP));
        pool.add(matrix.multiply(rest), look, casts);
        continue;
      }
      for (const [peg, how] of out.entries()) {
        look.highlight = peg === pointed ? 1 : 0;
        matrix.makeTranslation(this.#at.x, this.#at.y, this.#at.z - SUNK * (1 - how));
        matrix.multiply(turned.makeRotationZ((peg - turn) * STEP)).multiply(rest).multiply(flattened.makeScale(1, 1, FLAT + (1 - FLAT) * how));
        pool.add(matrix, look, casts);
      }
    }
  }

  end(machines: ReadonlyState['machines'] = []): void {
    for (const { pool } of this.#parts) pool.end();
    if (this.#out.size <= machines.length) return;
    const alive = new Set(machines.map((machine) => machine.id));
    for (const id of this.#out.keys()) if (!alive.has(id)) this.#out.delete(id);
  }

  dispose(): void {
    for (const { pool } of this.#parts) pool.dispose();
  }
}

const face = new Plane();
const towards = new Vector3(0, 0, 1);
const middle = new Vector3();
const hit = new Vector3();

/** Which peg of which machine a ray points at. */
export function pegUnder(state: ReadonlyState, ray: Ray): { machine: number; peg: number } | null {
  if (!modelIds().includes(MODEL)) return null;
  const peg = getModel(MODEL).parts.find((part) => part.name === 'peg');
  if (!peg?.position) return null;
  const ring = peg.position.y;
  let best: { machine: number; peg: number } | null = null;
  let least = Infinity;
  for (const machine of state.machines) {
    const bay = findBay(state, machine);
    const strip = state.strips.find((s) => s.id === machine.strip);
    if (!bay || !strip) continue;
    drumAt(bay.matrix, middle);
    middle.z += peg.position.z;
    if (!ray.intersectPlane(face.setFromNormalAndCoplanarPoint(towards, middle), hit)) continue;
    const away = Math.hypot(hit.x - middle.x, hit.y - middle.y);
    // Half the gap between two pegs, so that every spot of the ring belongs to one of them.
    const reach = ring * Math.sin(STEP / 2);
    const distance = hit.distanceTo(ray.origin);
    if (Math.abs(away - ring) > reach || distance > least) continue;
    const angle = Math.atan2(-(hit.x - middle.x), hit.y - middle.y);
    const index = Math.round(angle / STEP + turnAt(strip.steps + strip.phase, bay.place));
    least = distance;
    best = { machine: machine.id, peg: ((index % PEGS) + PEGS) % PEGS };
  }
  return best;
}
