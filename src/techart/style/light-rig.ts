import { BackSide, ConeGeometry, DirectionalLight, Group, Mesh, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import type { DataTexture } from 'three';
import { inks, parse } from './inks.ts';
import { LAMP_CELLS, LAMP_ROWS, createLampTexture, look } from './poster-material.ts';
import { beamVertexShader, callFragmentShader } from './poster-shader.ts';

export interface Lamp {
  x: number;
  y: number;
  z: number;
  /** 0 is off, 1 is a full-width cone. */
  power: number;
  /** Shines up, at land that hangs from the run above. */
  up?: boolean;
  /**
   * What it is for: the middle of the work. Its light fills a ball around this spot as well as its cone, so that
   * the machine stands in true colour, and not only the land under the lamp. The ball opens with the power.
   */
  pool?: { x: number; y: number; z: number; radius: number };
  /**
   * Calls the player to its bay. A flat cone of light stands behind whatever is there, so that
   * a machine is dark against it and an empty bay is an open stage. One at a time.
   */
  calls?: boolean;
  /** Radians by which the cone that `calls` leans to the left, for land that goes round a wheel. It lights nothing then. */
  leans?: number;
  /** Belongs to no run: it goes along with something that rides the strip, round the wheels too. */
  follows?: boolean;
}

/** The opening of the great doors, in the left end wall of the shed. */
export interface Doorway {
  /** The plane of the doors. Outside is to the left of it. */
  x: number;
  /** The middle of the opening. */
  z: number;
  width: number;
  /** Daylight does not go below the floor. */
  floor: number;
  /** Where the arch begins, and its highest point. */
  spring: number;
  crown: number;
}

/** A row of tall windows, described by the shapes that the moon throws through it on a wall that faces the audience. */
export interface MoonWindows {
  /** The foot of one shape on that wall, in the middle of it. */
  foot: Vector3;
  /** Which way a shape stands on that wall. Lean it, and the shapes slant. */
  up: Vector3;
  /** From one shape to the next, and the size of each. They end in a round arch. */
  pitch: number;
  width: number;
  height: number;
  /** Width of the glazing bar, which runs up the middle. */
  bar: number;
  /** A second bar goes across this high above the foot. Without it there is none. */
  cross?: number;
}

/**
 * Moonlight that falls into the hall through tall windows on the audience's side, which nobody ever sees.
 * It is described by where it lands: first of all, the shapes on the far wall.
 */
export interface Moonlight extends MoonWindows {
  /** From the hall towards the moon. */
  towards: Vector3;
  /** Which way a row runs on its wall. */
  along: Vector3;
  /** How wide the edge of a shape is sprayed. */
  spray: number;
  /**
   * From one row of windows to the row above it, counted up a shape on the far wall. That wall is too low for a
   * second row. The rows above and below fall on the side walls and the floors. Without it there is one row.
   */
  tier?: number;
  /**
   * Windows of another size for the row whose shapes stand here, on a wall nearer to the audience, and for
   * every row below it. A shape and the two metres under its foot must fit between two rows.
   */
  lower?: MoonWindows;
  /** As far as it reaches. Without it, everywhere. */
  reach?: { min: Vector3; max: Vector3 };
  /** A room that it does not reach: the cellar. */
  dark: { min: Vector3; max: Vector3 };
}

/** How far a lamp is aimed. Decides which run of the strip it belongs to. */
const AIM = 3;
/** About how wide a cone is where it meets the land. */
const WIDTH = 1.5;
/** The grain is drawn for a picture this many pixels high, and grows with it. */
const DRAWN_FOR = 1080;
const DOT = 0.8;
/** The beam goes a little below the floor, or the sprayed edge would lie on it. */
const BEAM_DEPTH = 1;

const NOWHERE = new Vector3(1e6, 1e6, 1e6);
const EVERYWHERE = new Vector3(-1e6, -1e6, -1e6);
/** A window narrower than nothing, which lets no moon in. */
const NO_WINDOW = new Vector4(-1, 0, 1, 0);

/** A ball of light opens like an iris: slowly at first and at the end. */
function opened(power: number): number {
  const t = Math.min(1, Math.max(0, power));
  return t * t * (3 - 2 * t);
}

/** What the lamp texture holds for a lamp, and the stretch of its row that its light reaches over. */
function written({ x, y, z, power, up, pool }: Lamp): { middle: number; reach: number; lamp: number[]; pool: number[] } {
  const radius = pool ? pool.radius * opened(power) : 0;
  return {
    middle: pool?.x ?? x,
    reach: pool ? radius : WIDTH * power,
    lamp: [x, y, z, up ? -power : power],
    pool: pool ? [pool.x, pool.y, pool.z, radius] : NO_LAMP.pool,
  };
}
/** A place that no lamp lights: a lamp far away, and a ball smaller than nothing. */
const NO_LAMP = { middle: 0, reach: 0, lamp: [0, 0, 1e6, 1], pool: [0, 0, 0, -1e6] };

/** From the calling lamp to the land. Hang it over the middle of the bay, with this much power. */
export const CALL_HEIGHT = 6;
export const CALL_POWER = 1.25;

/** The far wall of a cone, printed solid. White, because a yellow one is lost on the painted sky. */
function createCall(): Mesh<ConeGeometry, ShaderMaterial> {
  const radius = look.uLampRows.value.z * CALL_HEIGHT;
  const [r, g, b] = parse(inks.signal.day[0]);
  const material = new ShaderMaterial({
    name: 'calling light',
    vertexShader: beamVertexShader,
    fragmentShader: callFragmentShader,
    uniforms: { uGrain: look.uGrain, uDot: look.uDot, uColor: { value: new Vector3(r / 255, g / 255, b / 255) } },
    side: BackSide,
  });
  const mesh = new Mesh(new ConeGeometry(radius, CALL_HEIGHT, 48, 1, true).translate(0, -CALL_HEIGHT / 2, 0), material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * All the light in one scene: a sun that shines only inside the stage, work lamps
 * everywhere else, and the light inside the carriage. The stepped look itself is in the
 * poster material, which reads what is set here.
 */
export class LightRig {
  /** Add this to the scene. */
  readonly group = new Group();
  readonly #sun = new DirectionalLight('#ffffff', 1);
  readonly #lamps: DataTexture = createLampTexture();
  readonly #dayMin = EVERYWHERE.clone();
  readonly #dayMax = NOWHERE.clone();
  readonly #door = EVERYWHERE.clone();
  readonly #arch = new Vector4(0, 1, 0, 1);
  readonly #cabinMin = NOWHERE.clone();
  readonly #cabinMax = NOWHERE.clone();
  readonly #levels = EVERYWHERE.clone();
  readonly #rows = { left: 0, length: 1 };
  readonly #pools = new Vector4(0.7, 1, 1, 1);
  #stop = 1e6;
  readonly #calling = { light: new Vector4(0, 0, 0, 1), row: -1 };
  readonly #moon = {
    towards: new Vector3(0, 1, 0),
    across: new Vector4(),
    acrossLow: new Vector4(),
    up: new Vector4(),
    window: NO_WINDOW.clone(),
    windowLow: NO_WINDOW.clone(),
    rows: new Vector4(0, 1e6, -1e6, 0),
    cross: new Vector2(-1e6, -1e6),
    reachMin: EVERYWHERE.clone(),
    reachMax: NOWHERE.clone(),
    darkMin: NOWHERE.clone(),
    darkMax: NOWHERE.clone(),
  };
  readonly #call = createCall();

  constructor() {
    this.#sun.castShadow = true;
    this.group.add(this.#sun, this.#sun.target, this.#call);
  }

  /** Points the shadow map at the part of the scene that the sun reaches. */
  aimSun(center: Vector3, halfWidth: number, halfHeight = halfWidth, mapSize = 2048): void {
    const { shadow } = this.#sun;
    const { camera } = shadow;
    const far = Math.max(halfWidth, halfHeight) * 4;
    const mapHeight = Math.max(256, 2 ** Math.round(Math.log2((mapSize * halfHeight) / halfWidth)));
    if (shadow.map && (shadow.mapSize.x !== mapSize || shadow.mapSize.y !== mapHeight)) {
      // Three.js keeps a shadow map at the size it was made in, so a new size takes a new one.
      shadow.dispose();
      shadow.map = null;
    }
    shadow.mapSize.set(mapSize, mapHeight);
    this.#sun.target.position.copy(center);
    this.#sun.position.copy(center).addScaledVector(look.uSun.value, far / 2);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.near = 0;
    camera.far = far;
    camera.updateProjectionMatrix();
  }

  /** The sunlit box. Everything outside it is printed with the night plates. No box: day everywhere. */
  setDay(min = EVERYWHERE, max = NOWHERE): void {
    this.#dayMin.copy(min);
    this.#dayMax.copy(max);
  }

  /** Nothing is sunlit. */
  setNight(): void {
    this.setDay(NOWHERE, NOWHERE);
    this.closeDoors();
  }

  /**
   * Lets the day in. Everything beyond the doors is sunlit, and a beam in the shape of the opening
   * reaches this many metres into the hall. The walls beside it stay night.
   */
  openDoors({ x, z, width, floor, spring, crown }: Doorway, reach = 0): void {
    this.#door.set(x, x + reach, floor - BEAM_DEPTH);
    this.#arch.set(z, width / 2, spring, crown);
  }

  closeDoors(): void {
    this.#door.copy(EVERYWHERE);
  }

  /**
   * Lets the moon in. Whatever is drawn with the material `hall`, faces the moon and lies in the light of a
   * window is printed with its moon plate. Nothing casts a shadow in it.
   */
  setMoonlight(moonlight: Moonlight): void {
    const { towards, along, spray, tier = 1e6, lower, reach, dark } = moonlight;
    const moon = this.#moon;
    moon.towards.copy(towards).normalize();
    // A spot is `a` shapes along the row and `b` metres up a shape if it lies on the ray from there to the moon.
    const across = ({ foot, up, pitch }: MoonWindows, into: Vector4): void => {
      const axis = new Vector3().crossVectors(up, moon.towards);
      axis.divideScalar(axis.dot(along) * pitch);
      into.set(axis.x, axis.y, axis.z, 0.5 - axis.dot(foot));
    };
    const upAxis = new Vector3().crossVectors(moon.towards, along);
    upAxis.divideScalar(upAxis.dot(moonlight.up));
    across(moonlight, moon.across);
    moon.up.set(upAxis.x, upAxis.y, upAxis.z, -upAxis.dot(moonlight.foot));
    moon.window.set(moonlight.width / 2, moonlight.height - moonlight.width / 2, moonlight.pitch, moonlight.bar / 2);
    moon.rows.set(spray, tier, -1e6, 0);
    moon.cross.set(moonlight.cross ?? -1e6, -1e6);
    moon.acrossLow.copy(moon.across);
    moon.windowLow.copy(moon.window);
    if (lower) {
      // Heights are counted up a shape of the main row. A shape that stands otherwise is that much taller in them.
      const stretch = upAxis.dot(lower.up);
      const height = upAxis.dot(lower.foot) + moon.up.w;
      const row = Math.floor((height + 2) / tier);
      across(lower, moon.acrossLow);
      moon.windowLow.set(lower.width / 2, (lower.height - lower.width / 2) * stretch, lower.pitch, lower.bar / 2);
      moon.rows.set(spray, tier, row + 1, height - row * tier);
      moon.cross.y = lower.cross === undefined ? -1e6 : lower.cross * stretch;
    }
    moon.reachMin.copy(reach?.min ?? EVERYWHERE);
    moon.reachMax.copy(reach?.max ?? NOWHERE);
    moon.darkMin.copy(dark.min);
    moon.darkMax.copy(dark.max);
  }

  /** No moon. */
  clearMoonlight(): void {
    this.#moon.window.copy(NO_WINDOW);
    this.#moon.windowLow.copy(NO_WINDOW);
  }

  /** The inside of the carriage, where faces toward the window catch the light of the view. */
  setCabin(min: Vector3, max: Vector3): void {
    this.#cabinMin.copy(min);
    this.#cabinMax.copy(max);
  }

  /**
   * How the light of a work lamp ends: how wide the edge of its pool is sprayed, and how many times its ball
   * reaches further along each axis than its radius says. A machine is deeper than it is wide. `stop` below
   * the middle of the ball, or above it where the lamp shines up, the light ends in a line.
   */
  setPools(spray: number, stretch = new Vector3(1, 1, 1), stop = 1e6): void {
    this.#pools.set(spray, 1 / stretch.x, 1 / stretch.y, 1 / stretch.z);
    this.#stop = stop;
  }

  /**
   * Switches the work lamps. Any number of them costs two texture lookups, because each
   * point along a run only knows the lamp that reaches furthest over it. Two lamps in a run therefore never
   * light the same spot. The one light that `calls` is counted by itself, on top of them. Call it when a
   * lamp changes, not on every frame.
   *
   * `levels` are the heights between the runs, from the top, three at most. Lamps stand
   * between `left` and `left + length`.
   */
  setLamps(lamps: readonly Lamp[], levels: readonly number[], left: number, length: number): void {
    const rowOf = (lamp: Lamp): number => {
      const aim = lamp.y + (lamp.up ? AIM : -AIM);
      return levels.filter((level) => aim <= level).length;
    };
    const lit = lamps.filter((lamp) => lamp.power > 0 && !lamp.calls);
    const data = this.#lamps.image.data as Float32Array;
    this.#levels.set(levels[0] ?? -1e6, levels[1] ?? -1e6, levels[2] ?? -1e6);
    this.#rows.left = left;
    this.#rows.length = length;
    for (let row = 0; row < LAMP_ROWS; row++) {
      const here = lit.filter((lamp) => lamp.follows || rowOf(lamp) === row).map(written);
      for (let cell = 0; cell < LAMP_CELLS; cell++) {
        const x = left + ((cell + 0.5) / LAMP_CELLS) * length;
        // A spot belongs to the lamp whose light reaches furthest over it, so that a lamp which is only just coming
        // on takes nothing from the one beside it.
        let mine = NO_LAMP;
        let furthest = -Infinity;
        for (const one of here) {
          const over = one.reach - Math.abs(one.middle - x);
          if (over <= furthest) continue;
          mine = one;
          furthest = over;
        }
        data.set(mine.lamp, (row * LAMP_CELLS + cell) * 4);
        data.set(mine.pool, ((row + LAMP_ROWS) * LAMP_CELLS + cell) * 4);
      }
    }
    this.#lamps.needsUpdate = true;
    // It is a light of its own, so it lights its whole bay whatever the lamps beside it do.
    const call = lamps.find((lamp) => lamp.calls && lamp.power > 0);
    this.#call.visible = call !== undefined;
    this.#calling.row = call && !call.leans ? rowOf(call) : -1;
    if (call) {
      this.#calling.light.set(call.x, call.y, call.z, call.up ? -call.power : call.power);
      this.#call.position.copy(call);
      this.#call.scale.set(call.power, call.up ? -1 : 1, call.power);
      this.#call.rotation.z = call.leans ?? 0;
    }
  }

  /** Makes this the light that everything is drawn in. Call it before each render. */
  use(canvasHeight: number): void {
    look.uDot.value = DOT * (canvasHeight / DRAWN_FOR);
    look.uLamps.value = this.#lamps;
    look.uLampRows.value.x = this.#rows.left;
    look.uLampRows.value.y = this.#rows.length;
    look.uLampLevels.value.copy(this.#levels);
    look.uLampPool.value.copy(this.#pools);
    look.uLampStop.value = this.#stop;
    look.uCall.value.copy(this.#calling.light);
    look.uCallRow.value = this.#calling.row;
    look.uStageMin.value.copy(this.#dayMin);
    look.uStageMax.value.copy(this.#dayMax);
    look.uDoor.value.copy(this.#door);
    look.uArch.value.copy(this.#arch);
    look.uCabinMin.value.copy(this.#cabinMin);
    look.uCabinMax.value.copy(this.#cabinMax);
    look.uMoon.value.copy(this.#moon.towards);
    look.uMoonAcross.value.copy(this.#moon.across);
    look.uMoonAcrossLow.value.copy(this.#moon.acrossLow);
    look.uMoonUp.value.copy(this.#moon.up);
    look.uMoonWindow.value.copy(this.#moon.window);
    look.uMoonWindowLow.value.copy(this.#moon.windowLow);
    look.uMoonRows.value.copy(this.#moon.rows);
    look.uMoonCross.value.copy(this.#moon.cross);
    look.uMoonMin.value.copy(this.#moon.reachMin);
    look.uMoonMax.value.copy(this.#moon.reachMax);
    look.uDarkMin.value.copy(this.#moon.darkMin);
    look.uDarkMax.value.copy(this.#moon.darkMax);
  }

  /** Frees what this scene's light holds on the graphics card. The palette and grain are shared, and stay. */
  dispose(): void {
    this.#sun.dispose();
    this.#lamps.dispose();
    this.#call.geometry.dispose();
    this.#call.material.dispose();
    this.group.removeFromParent();
  }
}
