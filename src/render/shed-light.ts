import { Vector3 } from 'three';
import { FITTINGS, RAIL } from '../models/measures.ts';
import type { Lamp, LightRig } from '../techart/style/light-rig.ts';
import { QUALITY } from './quality.ts';
import type { Quality } from './quality.ts';
import { CARRIAGE } from './works.ts';
import type { Bay } from './bays.ts';
import type { Works } from './works.ts';

/**
 * The sunlit box, from the stage's left end: from behind the locomotive's front to the turn of
 * the Great Wheel, and from the painted sky to the train. It ends just below the deck under the rails,
 * which would otherwise be half day and half night.
 */
const DAY = { left: 14.6, right: 46.5, bottom: -3.05, top: 17.2, back: -14, front: 9 };
/** The cabin's light stops just inside the carriage's own walls. */
const WALL = 0.05;

/**
 * Moonlight in the hall, counted like the building from the stage's left end. It comes from high on the
 * audience's left, through windows like those of the far wall, and lies on that wall in leaning shapes.
 */
const MOON = {
  towards: new Vector3(-0.5, 0.65, 0.57),
  /** Where one shape stands on the far wall, and how far it leans, in degrees. Its top leans towards the moon. */
  foot: { x: 7, y: 1.5, z: -28 },
  lean: -14,
  pitch: 10,
  width: 5.6,
  height: 15,
  bar: 0.36,
  spray: 0.28,
  /** Rows fall one above the other. On the far wall there is room for one, and the next ones lie on the floors and the side walls. */
  tier: 32,
  /**
   * The row that falls on the wall of the Undercroft has narrower windows, one over each pier of that wall, and they
   * stand upright. A leaning shape as wide as those above lay across the rims of the arches and stopped being a window.
   */
  lower: { foot: { x: 1.24, y: -20.4, z: 7.6 }, lean: 0, pitch: 9.12, width: 4.2, height: 14.4, bar: 0.3, cross: 12.3 },
  /** It stops short of the right end wall, whose piers cut every shape to pieces. */
  reach: { right: 78.9 },
  /**
   * The cellar stays dark, from its back wall to just behind the faces that the audience sees, and so does the
   * side of the opening behind the Great Wheel.
   */
  dark: { left: -17, right: 57.6, bottom: -27, top: -4.2, back: -25, front: 7.3 },
};

/**
 * A work lamp lights its machine as well as the land under it: a ball of light around the work, counted from
 * the middle of the bay on the land. It holds the tool, the frame and the drum, and it is deeper than it is wide,
 * because the drum stands out in front. The edge of the light is sprayed this wide.
 */
const POOL = { x: 0.3, y: 1.9, z: 1.2, radius: 2.9, stretch: new Vector3(1, 1.15, 1.5), spray: 0.25 };
const LAMP = FITTINGS['work-lamp'];
/** The light stops just under the machine's feet. The rail that they stand on stays in the night. */
const STOP = POOL.y - RAIL.foot + 0.04;

const bulb = new Vector3();

/** How high over the strip the middle of a pool lies, so that its light stops at the rail. */
export const POOL_OVER_LAND = POOL.y;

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
    this.#rig.setPools(POOL.spray, POOL.stretch, STOP);
    this.#rig.setLamps(lamps.map(withPool), works.levels, from - 10, to - from + 20);
  }

  /** The stage is open to the day from where the train begins. */
  #open(works: Works): void {
    const { stage, carriage } = works;
    const left = stage.from + DAY.left;
    const right = stage.from + DAY.right;
    this.#rig.setDay(new Vector3(left, stage.y + DAY.bottom, DAY.back), new Vector3(right, stage.y + DAY.top, DAY.front));
    this.#rig.aimSun(new Vector3((left + right) / 2, stage.y + 1, -1), (right - left) / 2 + 3, 11, this.#shadowMap);
    this.#rig.setCabin(
      new Vector3(carriage.min.x - WALL, carriage.min.y - WALL, carriage.min.z + WALL),
      new Vector3(carriage.max.x + WALL, carriage.min.y - CARRIAGE.floor + CARRIAGE.roof, carriage.max.z - WALL),
    );
    this.#moonlight(works);
  }

  #moonlight({ stage }: Works): void {
    const { towards, lower, reach, dark, spray, tier, ...main } = MOON;
    const windows = <W extends { foot: { x: number; y: number; z: number }; lean: number }>({ foot, lean, ...size }: W) => {
      const angle = (lean * Math.PI) / 180;
      return { ...size, foot: new Vector3(stage.from + foot.x, stage.y + foot.y, foot.z), up: new Vector3(Math.sin(angle), Math.cos(angle), 0) };
    };
    this.#rig.setMoonlight({
      ...windows(main),
      towards,
      along: new Vector3(1, 0, 0),
      spray,
      tier,
      lower: windows(lower),
      reach: { min: new Vector3(-1e6, -1e6, -1e6), max: new Vector3(stage.from + reach.right, 1e6, 1e6) },
      dark: {
        min: new Vector3(stage.from + dark.left, stage.y + dark.bottom, dark.back),
        max: new Vector3(stage.from + dark.right, stage.y + dark.top, dark.front),
      },
    });
  }
}

/**
 * A lamp hangs over the far edge of its bay. Its pool lies around the work, also where everything hangs upside down.
 * A lamp of a scene brings its own.
 */
/** The work lamp of a bay, whether a machine stands there or not. With a `spot` it lights only so many metres of bare land. */
export function lampOver({ matrix, hanging }: Bay, power: number, spot?: number): Lamp {
  const [middle, land] = [matrix.elements[12]!, matrix.elements[13]!];
  const { x, y, z } = bulb.copy(LAMP).applyMatrix4(matrix);
  return { x, y, z, power, up: hanging, ...(spot && { pool: { x: middle, y: land, z: 0, radius: spot } }) };
}

function withPool(lamp: Lamp): Lamp {
  if (lamp.calls || lamp.pool) return lamp;
  const way = lamp.up ? -1 : 1;
  return { ...lamp, pool: { x: lamp.x + way * (POOL.x - LAMP.x), y: lamp.y + way * (POOL.y - LAMP.y), z: lamp.z + POOL.z - LAMP.z, radius: POOL.radius } };
}

function same(a: readonly Lamp[], b: readonly Lamp[]): boolean {
  const keys = ['x', 'y', 'z', 'power', 'calls', 'leans'] as const;
  return a.length === b.length && a.every((lamp, i) => keys.every((key) => lamp[key] === b[i]![key]));
}
