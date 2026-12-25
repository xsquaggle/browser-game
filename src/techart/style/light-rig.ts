import { BackSide, ConeGeometry, DirectionalLight, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, ShaderMaterial, Vector3, Vector4 } from 'three';
import type { DataTexture } from 'three';
import { inks, parse } from './inks.ts';
import { LAMP_CELLS, LAMP_ROWS, createLampTexture, look } from './poster-material.ts';
import { beamFragmentShader, beamVertexShader, callFragmentShader } from './poster-shader.ts';

export interface Lamp {
  x: number;
  y: number;
  z: number;
  /** 0 is off, 1 is a full-width cone. */
  power: number;
  /** Shines up, at land that hangs from the run above. */
  up?: boolean;
  /**
   * Calls the player to its bay. A flat cone of light stands behind whatever is there, so that
   * a machine is dark against it and an empty bay is an open stage. One at a time.
   */
  calls?: boolean;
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

/** How far a lamp is aimed. Decides which run of the strip it belongs to. */
const AIM = 3;
/** Length of the visible shaft. It ends just above flat land. */
const SHAFT = 4.3;
/** The grain is drawn for a picture this many pixels high, and grows with it. */
const DRAWN_FOR = 1080;
const DOT = 0.8;
/** The beam goes a little below the floor, or the sprayed edge would lie on it. */
const BEAM_DEPTH = 1;

const NOWHERE = new Vector3(1e6, 1e6, 1e6);
const EVERYWHERE = new Vector3(-1e6, -1e6, -1e6);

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
  #shafts: InstancedMesh;
  readonly #call = createCall();

  constructor() {
    this.#sun.castShadow = true;
    this.#shafts = this.#createShafts(16);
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

  /** The inside of the carriage, where faces toward the window catch the light of the view. */
  setCabin(min: Vector3, max: Vector3): void {
    this.#cabinMin.copy(min);
    this.#cabinMax.copy(max);
  }

  /**
   * Switches the work lamps. Any number of them costs one texture lookup, because each
   * point along a run only knows its nearest lamp. Two cones in a run therefore never
   * light the same spot. Call it when a lamp changes, not on every frame.
   *
   * `levels` are the heights between the runs, from the top, three at most. Lamps stand
   * between `left` and `left + length`.
   */
  setLamps(lamps: readonly Lamp[], levels: readonly number[], left: number, length: number): void {
    const lit = lamps.filter((lamp) => lamp.power > 0);
    const data = this.#lamps.image.data as Float32Array;
    this.#levels.set(levels[0] ?? -1e6, levels[1] ?? -1e6, levels[2] ?? -1e6);
    this.#rows.left = left;
    this.#rows.length = length;
    for (let row = 0; row < LAMP_ROWS; row++) {
      const here = lit.filter((lamp) => {
        const aim = lamp.y + (lamp.up ? AIM : -AIM);
        return levels.filter((level) => aim <= level).length === row;
      });
      for (let cell = 0; cell < LAMP_CELLS; cell++) {
        const x = left + ((cell + 0.5) / LAMP_CELLS) * length;
        let nearest: Lamp | undefined;
        for (const lamp of here) if (!nearest || Math.abs(lamp.x - x) < Math.abs(nearest.x - x)) nearest = lamp;
        const texel = nearest ? [nearest.x, nearest.y, nearest.z, nearest.up ? -nearest.power : nearest.power] : [0, 0, 1e6, 1];
        data.set(texel, (row * LAMP_CELLS + cell) * 4);
      }
    }
    this.#lamps.needsUpdate = true;
    this.#placeShafts(lit.filter((lamp) => !lamp.calls));
    const call = lit.find((lamp) => lamp.calls);
    this.#call.visible = call !== undefined;
    if (call) {
      this.#call.position.copy(call);
      this.#call.scale.set(call.power, call.up ? -1 : 1, call.power);
    }
  }

  /** Makes this the light that everything is drawn in. Call it before each render. */
  use(canvasHeight: number): void {
    look.uDot.value = DOT * (canvasHeight / DRAWN_FOR);
    look.uLamps.value = this.#lamps;
    look.uLampRows.value.x = this.#rows.left;
    look.uLampRows.value.y = this.#rows.length;
    look.uLampLevels.value.copy(this.#levels);
    look.uStageMin.value.copy(this.#dayMin);
    look.uStageMax.value.copy(this.#dayMax);
    look.uDoor.value.copy(this.#door);
    look.uArch.value.copy(this.#arch);
    look.uCabinMin.value.copy(this.#cabinMin);
    look.uCabinMax.value.copy(this.#cabinMax);
  }

  /** Frees what this scene's light holds on the graphics card. The palette and grain are shared, and stay. */
  dispose(): void {
    this.#sun.dispose();
    this.#lamps.dispose();
    this.#disposeShafts();
    this.#call.geometry.dispose();
    this.#call.material.dispose();
    this.group.removeFromParent();
  }

  #disposeShafts(): void {
    this.#shafts.removeFromParent();
    this.#shafts.geometry.dispose();
    (this.#shafts.material as ShaderMaterial).dispose();
    this.#shafts.dispose();
  }

  #placeShafts(lamps: readonly Lamp[]): void {
    if (lamps.length > this.#shafts.instanceMatrix.count) {
      this.#disposeShafts();
      this.#shafts = this.#createShafts(lamps.length * 2);
    }
    const matrix = new Matrix4();
    for (const [i, { x, y, z, power, up }] of lamps.entries()) {
      matrix.makeRotationX(up ? Math.PI : 0).scale(new Vector3(power, 1, power)).setPosition(x, y, z);
      this.#shafts.setMatrixAt(i, matrix);
    }
    this.#shafts.count = lamps.length;
    this.#shafts.visible = lamps.length > 0;
    this.#shafts.instanceMatrix.needsUpdate = true;
  }

  #createShafts(capacity: number): InstancedMesh {
    const spread = look.uLampRows.value.z;
    const geometry = new ConeGeometry(spread * SHAFT, SHAFT, 40, 1, true).translate(0, -SHAFT / 2, 0);
    const [r, g, b] = parse(inks.glow.day[2]);
    const material = new ShaderMaterial({
      name: 'lamp shaft',
      vertexShader: beamVertexShader,
      fragmentShader: beamFragmentShader,
      uniforms: {
        uGrain: look.uGrain,
        uDot: look.uDot,
        uColor: { value: new Vector3(r / 255, g / 255, b / 255) },
        uDensity: { value: 0.8 },
      },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }
}
