import { Vector3 } from 'three';
import type { Lamp, LightRig } from '../techart/style/light-rig.ts';
import { CARRIAGE } from './works.ts';
import type { Works } from './works.ts';

/** Daylight ends this far below the stage and beyond its right-hand end. */
const DAY = { below: 3.2, beyond: 5.2 };
/** The cabin's light stops just inside the carriage's own walls. */
const WALL = 0.05;

/** Lights the shed: day on the stage, and a pool of light under every machine at work. */
export class ShedLight {
  readonly #rig: LightRig;
  #works: Works | null = null;
  #lamps: readonly Lamp[] = [];

  constructor(rig: LightRig) {
    this.#rig = rig;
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
  #open({ stage, bounds, carriage }: Works): void {
    const right = stage.to + DAY.beyond;
    this.#rig.setDay(new Vector3(stage.train + 0.4, stage.y - DAY.below, bounds.min.z - 30), new Vector3(right, stage.y + 60, 14));
    const middle = (stage.train + right) / 2;
    this.#rig.aimSun(new Vector3(middle, stage.y + 1, -1), (right - stage.train) / 2 + 3, 11, 4096);
    this.#rig.setCabin(
      new Vector3(carriage.min.x - WALL, carriage.min.y - WALL, carriage.min.z + WALL),
      new Vector3(carriage.max.x + WALL, carriage.min.y - CARRIAGE.floor + CARRIAGE.roof, carriage.max.z - WALL),
    );
  }
}

function same(a: readonly Lamp[], b: readonly Lamp[]): boolean {
  return a.length === b.length && a.every((lamp, i) => lamp.x === b[i]!.x && lamp.y === b[i]!.y && lamp.z === b[i]!.z && lamp.power === b[i]!.power);
}
