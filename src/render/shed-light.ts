import { Vector3 } from 'three';
import type { Lamp, LightRig } from '../techart/style/light-rig.ts';
import { QUALITY } from './quality.ts';
import type { Quality } from './quality.ts';
import { CARRIAGE } from './works.ts';
import type { Works } from './works.ts';

/**
 * The sunlit box, from the stage's left end: from behind the locomotive's front to the turn of
 * the Great Wheel, and from the painted sky to the train.
 */
const DAY = { left: 14.6, right: 46.5, bottom: -2.7, top: 17.2, back: -14, front: 9 };
/** The cabin's light stops just inside the carriage's own walls. */
const WALL = 0.05;

/** Lights the shed: day on the stage, and a pool of light under every machine at work. */
export class ShedLight {
  readonly #rig: LightRig;
  #works: Works | null = null;
  #shadowMap = QUALITY.high.shadowMap;
  #lamps: readonly Lamp[] = [];

  constructor(rig: LightRig) {
    this.#rig = rig;
  }

  setQuality({ shadowMap }: Quality): void {
    if (shadowMap === this.#shadowMap) return;
    this.#shadowMap = shadowMap;
    this.#works = null;
  }

  /** After something else has set the light: the next sync() sets all of it again. */
  restore(): void {
    this.#rig.closeDoors();
    this.#works = null;
    this.#lamps = [];
  }

  /** Call it on every frame. It does something only when the works or a lamp have changed. */
  sync(works: Works, lamps: readonly Lamp[]): void {
    const moved = works !== this.#works;
    this.#works = works;
    if (moved) this.#open(works);
    if (!moved && same(lamps, this.#lamps)) return;
    this.#lamps = lamps;
    const { from, to } = works.stage;
    this.#rig.setLamps(lamps, works.levels, from - 10, to - from + 20);
  }

  /** The stage is open to the day from where the train begins. */
  #open({ stage, carriage }: Works): void {
    const left = stage.from + DAY.left;
    const right = stage.from + DAY.right;
    this.#rig.setDay(new Vector3(left, stage.y + DAY.bottom, DAY.back), new Vector3(right, stage.y + DAY.top, DAY.front));
    this.#rig.aimSun(new Vector3((left + right) / 2, stage.y + 1, -1), (right - left) / 2 + 3, 11, this.#shadowMap);
    this.#rig.setCabin(
      new Vector3(carriage.min.x - WALL, carriage.min.y - WALL, carriage.min.z + WALL),
      new Vector3(carriage.max.x + WALL, carriage.min.y - CARRIAGE.floor + CARRIAGE.roof, carriage.max.z - WALL),
    );
  }
}

function same(a: readonly Lamp[], b: readonly Lamp[]): boolean {
  const keys = ['x', 'y', 'z', 'power', 'calls'] as const;
  return a.length === b.length && a.every((lamp, i) => keys.every((key) => lamp[key] === b[i]![key]));
}
