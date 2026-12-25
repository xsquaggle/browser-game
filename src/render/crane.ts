/**
 * The crane over the stage. It carries the machine that the player has in hand and lets it down
 * where they put it. While nobody builds, the next machine to buy hangs there under its dust sheet.
 */
import { MathUtils, Matrix4 } from 'three';
import type { Object3D } from 'three';
import { manifest } from '../content/manifest.ts';
import { hasModel } from '../models/registry.ts';
import { MAIN } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { EYE, raised } from '../techart/animations/crane.animation.ts';
import { strapsFor } from '../techart/animations/sling.animation.ts';
import { getAnimation, hasAnimation } from '../techart/animation.ts';
import type { Bay } from './bays.ts';
import { Builder } from './builder.ts';
import { ModelBatch } from './model-batch.ts';
import { idleInput } from './motion.ts';
import type { Works } from './works.ts';

/** Where it waits, in metres from the stage's left end. */
const HOME = 7;
/**
 * How high the hook waits, as in its animation: low over a free bay, lower still when the player
 * points there, and clear of a machine that stands there.
 */
const LOW = 0.28;
const POINTED = 0.42;
const CLEAR = -0.16;
/** Seconds that a machine takes to come down, and the first of its kind, which is worth watching. */
const DOWN = 0.34;
const FIRST_DOWN = 0.7;
/** Seconds for the hook to let go, and for a dust sheet to slide off. */
const LET_GO = 0.12;
const SHEET_OFF = 1;
/** Seconds for which a machine that has just been paid for hangs there without its sheet. */
const ON_SHOW = 8;
/** How fast the hook goes up and down, and the crane along the stage. Per second. */
const HOIST = 7;
const DRIVE = 6;
/** How fast the straps are taken up for another machine. Per second. */
const STRAPS = 15;
/** How the load swings: how fast, how soon it hangs still, how far at most. */
const SWING = { speed: 3, damping: 1.7, most: 0.13, push: 0.09 };

/** Machines that only work upside down never stand on the stage, so they do not hang in the crane either. */
const ONLY_HANGS: ReadonlySet<string> = new Set(manifest.flatMap(({ id, design }) => {
  const runs = design && 'worksOnRuns' in design ? (design.worksOnRuns as readonly string[]) : null;
  return runs && !runs.includes('upright') ? [id] : [];
}));

const sheetFor = (kind: string): string => `dust-sheet-${kind}`;

interface Load {
  kind: string;
  /** The first of its kind comes under a sheet. */
  first: boolean;
  /** 0 to 1, as it comes into being high up, where few look. */
  grown: number;
  /** Seconds since it has hung there without a sheet. */
  shown: number;
}

/** A machine on its way down. */
interface Descent {
  machine: number;
  /** The bay, and where it hung before. */
  x: number;
  fromX: number;
  fromHook: number;
  seconds: number;
  lasts: number;
}

/** What the crane is told on each frame. */
export interface CraneOrders {
  /** The kind of machine in hand, or null. */
  kind: string | null;
  /** Where on the stage it would go, or null. */
  over: Bay | null;
  /** That bay is free. */
  free: boolean;
  /** The player points there, and a click would put it down. */
  pointed: boolean;
  /** A scene is on, and the hook must not be in its way. */
  away: boolean;
  /** Somebody looks, so a sheet may come off. */
  watched: boolean;
}

const input = idleInput();
const at = new Matrix4(), hung = new Matrix4(), turned = new Matrix4();

export class Crane {
  readonly #parent: Object3D;
  readonly #crane: ModelBatch;
  readonly #sling: ModelBatch;
  readonly #sheets = new Map<string, ModelBatch>();
  readonly #draw: (kind: string, at: Matrix4) => void;
  /** Metres from the stage's left end, and metres per second. */
  #x = HOME;
  #speed = 0;
  /** 1 down in the bay, -1 as high as it goes. */
  #hook = CLEAR;
  #sway = 0;
  #swing = 0;
  #load: Load | null = null;
  #sheet: { kind: string; off: number; at: Matrix4 } | null = null;
  #down: Descent | null = null;
  #letGo = 0;
  /** The machine that the straps are around, and how far up they are taken for it. */
  #holds: string | null = null;
  #straps = strapsFor(null);
  #strips: ReadonlyState['strips'] | null = null;

  static get isThere(): boolean {
    return hasModel('crane') && hasModel('sling');
  }

  /** `draw` shows a machine that hangs in the sling. */
  constructor(parent: Object3D, draw: (kind: string, at: Matrix4) => void) {
    this.#parent = parent;
    this.#crane = new ModelBatch(parent, 'crane', getAnimation('crane'));
    this.#sling = new ModelBatch(parent, 'sling', getAnimation('sling'));
    this.#draw = draw;
  }

  /** Whether it can reach a bay. */
  static reaches({ strip, run }: Pick<Bay, 'strip' | 'run'>): boolean {
    return strip === MAIN && run === 'stage';
  }

  /**
   * Lets a machine down that has just been put into a bay of the stage. Returns the seconds until
   * it stands there.
   */
  lower(machine: number, kind: string, bay: Bay, { stage }: Works): number {
    const brought = this.#load?.kind === kind;
    const lasts = brought && this.#load?.first ? FIRST_DOWN : DOWN;
    const x = bay.matrix.elements[12]! - stage.from;
    // It takes what it holds, or whatever the player has picked up elsewhere.
    this.#down = { machine, x, fromX: this.#x, fromHook: this.#hook, seconds: 0, lasts };
    if (!brought) this.#sheet = null;
    this.#holds = kind;
    this.#load = null;
    return lasts;
  }

  /** Where a machine is while it comes down, or null if it stands. The answer is reused. */
  carries(machine: number): Matrix4 | null {
    return this.#down?.machine === machine ? hung : null;
  }

  /** Whether what the player has in hand hangs right over a bay, so that no ghost is needed there. */
  holdsOver(bay: Bay, { stage }: Works): boolean {
    return this.#load !== null && this.#hook > LOW - 0.1 && Math.abs(stage.from + this.#x - bay.matrix.elements[12]!) < 0.4;
  }

  sync(state: ReadonlyState, { stage }: Works, orders: CraneOrders, seconds: number): void {
    if (state.strips !== this.#strips) this.#startOver(state);
    this.#strips = state.strips;
    for (const batch of [this.#crane, this.#sling, ...this.#sheets.values()]) batch.begin();
    const step = Math.min(seconds, 0.1);
    if (this.#down) this.#comeDown(this.#down, step);
    else this.#goOn(state, stage, orders, step);

    at.makeTranslation(stage.from + this.#x, stage.y, 0);
    input.amount = this.#hook;
    this.#crane.add(at, input, undefined, false);
    // Whatever hangs in the hook swings around it.
    hung.copy(at).multiply(turned.makeTranslation(0, raised(this.#hook) + EYE, 0)).multiply(turned.makeRotationZ(this.#sway)).multiply(turned.makeTranslation(0, -EYE, 0));
    // Until it has let go of a machine the straps stay as long as that one needs them.
    if (this.#load) this.#holds = this.#load.kind;
    else if (!this.#down && this.#letGo <= 0) this.#holds = null;
    this.#straps += (strapsFor(this.#holds) - this.#straps) * (1 - Math.exp(-STRAPS * step));
    input.amount = this.#straps;
    this.#sling.add(hung, input, undefined, false);
    this.#showLoad(state, orders.watched, step);
    for (const batch of [this.#crane, this.#sling, ...this.#sheets.values()]) batch.end();
  }

  /** A loaded game finds the crane at rest. */
  #startOver(state: ReadonlyState): void {
    this.#x = HOME;
    this.#hook = CLEAR;
    this.#speed = this.#sway = this.#swing = this.#letGo = 0;
    this.#down = this.#sheet = null;
    const next = nextMachine(state);
    this.#load = next === null ? null : { kind: next, first: true, grown: 1, shown: 0 };
    this.#holds = next;
    this.#straps = strapsFor(next);
  }

  #comeDown(down: Descent, seconds: number): void {
    down.seconds += seconds;
    const t = Math.min(1, down.seconds / down.lasts);
    const along = MathUtils.smoothstep(t, 0, 0.7);
    this.#x = down.fromX + (down.x - down.fromX) * along;
    this.#hook = down.fromHook + (1 - down.fromHook) * t;
    this.#sway *= 1 - t;
    this.#swing = this.#speed = 0;
    if (t < 1) return;
    this.#down = null;
    this.#letGo = LET_GO;
  }

  #goOn(state: ReadonlyState, stage: Works['stage'], { kind, over, free, pointed, away }: CraneOrders, seconds: number): void {
    if ((this.#letGo -= seconds) > 0) return;
    const inHand = kind !== null && !ONLY_HANGS.has(kind) ? kind : null;
    const wanted = away ? null : (inHand ?? this.#onShow(state) ?? nextMachine(state));
    const holds = this.#load?.kind ?? null;
    const waits = over && free ? (pointed ? POINTED : LOW) : CLEAR;
    let hook = away ? -1 : waits;
    if (holds !== wanted) {
      // It goes up with what it has, or with nothing, and comes back with the other.
      hook = this.#load || wanted !== null ? -1 : waits;
      if (this.#hook < -0.9) this.#take(state, wanted);
    }
    this.#hook += (hook - this.#hook) * (1 - Math.exp(-HOIST * seconds));

    const goal = over ? over.matrix.elements[12]! - stage.from : kind === null || away ? HOME : this.#x;
    const push = DRIVE * DRIVE * (goal - this.#x) - 2 * DRIVE * this.#speed;
    this.#speed += push * seconds;
    this.#x += this.#speed * seconds;
    this.#swing += (-SWING.speed * SWING.speed * this.#sway - SWING.damping * this.#swing - push * SWING.push * 0.1) * seconds;
    this.#sway = MathUtils.clamp(this.#sway + this.#swing * seconds, -SWING.most, SWING.most);
  }

  #take(state: ReadonlyState, kind: string | null): void {
    this.#sheet = null;
    this.#load = kind === null ? null : { kind, first: !state.machines.some((machine) => machine.kind === kind), grown: 0, shown: 0 };
  }

  /** The machine that has just lost its sheet stays for a moment, and is not taken away again at once. */
  #onShow(state: ReadonlyState): string | null {
    const load = this.#load;
    if (!load?.first || !state.unlocked.includes(load.kind) || load.shown > ON_SHOW) return null;
    return state.machines.some(({ kind }) => kind === load.kind) ? null : load.kind;
  }

  #showLoad(state: ReadonlyState, watched: boolean, seconds: number): void {
    const load = this.#load;
    if (load) {
      load.grown = Math.min(1, load.grown + seconds / 0.2);
      if (load.first && !this.#sheet && load.shown === 0 && hasModel(sheetFor(load.kind))) {
        this.#sheet = { kind: load.kind, off: 0, at: new Matrix4() };
      }
      if (load.grown < 1) hung.multiply(turned.makeTranslation(0, EYE * (1 - load.grown), 0)).multiply(turned.makeScale(load.grown, load.grown, load.grown));
      const uncovered = !this.#sheet || this.#sheet.off > 0;
      if (uncovered) {
        load.shown += seconds;
        this.#draw(load.kind, hung);
      }
    }

    const sheet = this.#sheet;
    if (!sheet) return;
    // It slides off once the machine is paid for and hangs still. From one that is let down it slides on.
    const still = watched && this.#hook > CLEAR - 0.12 && Math.abs(this.#speed) < 1.5;
    if (sheet.off > 0 || !load || (still && state.unlocked.includes(sheet.kind))) sheet.off += seconds / SHEET_OFF;
    if (load || this.#down) sheet.at.copy(hung);
    if (sheet.off >= 1) {
      this.#sheet = null;
      return;
    }
    input.amount = sheet.off;
    this.#sheetFor(sheet.kind).add(sheet.at, input, undefined, false);
  }

  #sheetFor(kind: string): ModelBatch {
    let batch = this.#sheets.get(kind);
    if (!batch) {
      const id = sheetFor(kind);
      this.#sheets.set(kind, (batch = new ModelBatch(this.#parent, id, hasAnimation(id) ? getAnimation(id) : null)));
      batch.begin();
    }
    return batch;
  }
}

/** The next machine that the player can buy, if it has a sheet to hang under. */
function nextMachine({ unlocked }: ReadonlyState): string | null {
  const next = Builder.kinds().find((kind) => !unlocked.includes(kind) && !ONLY_HANGS.has(kind));
  return next !== undefined && hasModel(sheetFor(next)) ? next : null;
}
