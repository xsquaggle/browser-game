/**
 * What the last scene brings along: the blank page, the bank that carries the land, rails that lie
 * down ahead of the train, and steam. Everything is measured from the left end of the stage.
 */
import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { block, crease, ink, join } from '../../../models/kit.ts';
import { DOOR, SHED, TRACK } from '../../../models/parts/shed-measures.ts';
import { materialFor } from '../../../techart/materials.ts';
import { inks } from '../../../techart/style/inks.ts';
import { InstancePool, PLAIN_LOOK } from '../../instance-pool.ts';
import { BANK_TO, BEATS, FALLS_FOR, JOURNEY, NEXT_DOOR, PAGE, bankUpAt, clamp, pageInAt, railheadAt, rolledAt, whenRolled } from './plan.ts';
import { CHIMNEY, LOCOMOTIVE_AT } from './plan.ts';

/** The page is so large that nobody sees where it ends. */
const WIDE = 5000;
/** The doors stand in the left wall, and the page outside begins at their sill. */
const SILL = SHED.left - 0.6;
/** The page comes in with this much room to the door frame on each side. */
const TONGUE = { back: DOOR.z - DOOR.width / 2 + 0.35, front: DOOR.z + DOOR.width / 2 - 0.35, to: TRACK.from + 0.4 } as const;

const SLEEPER = { pitch: 1, first: TRACK.from - 0.4 } as const;
/** Sleepers fall from this height. */
const DROP = 2.6;

const STEAM = { from: JOURNEY.toDoors - 2, every: 4, lasts: 4.4 } as const;
const PUFFS = 9;
/** The wind takes it over the land, past the windows, and off the locomotive. */
const WIND = 5.5;

const solid = () => materialFor('solid').surface;
const matrix = new Matrix4();

/** A sheet of blank paper that light falls on, one metre square, from x = 0 to the right. */
function sheet(): BufferGeometry {
  return ink(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), 'paper', { tone: 1 });
}

/** One metre of the bank, from x = 0 to the right, one metre high. Its sides are one flat shade, because it is stretched. */
function bank(): BufferGeometry {
  const { half } = PAGE;
  const side = (turn: number, length: number, x: number, z: number) => ink(new PlaneGeometry(length, 1).rotateY(turn).translate(x, 0.5, z), 'paper', { tone: -0.2 });
  return join(
    ink(new PlaneGeometry(1, half * 2).rotateX(-Math.PI / 2).translate(0.5, 1, 0), 'paper', { tone: 1 }),
    side(0, 1, 0.5, half), side(Math.PI, 1, 0.5, -half), side(-Math.PI / 2, half * 2, 0, 0), side(Math.PI / 2, half * 2, 1, 0),
  );
}

function sleeper(): BufferGeometry {
  return ink(block(0.42, 0.12, 3.1, { bevel: 0.03 }), 'timber');
}

/** Both rails, one metre long. */
function rails(): BufferGeometry {
  return join(...[-TRACK.gauge, TRACK.gauge].map((z) => ink(block(1, 0.09, 0.14, { bevel: 0 }).translate(0.5, 0, z), 'brass')));
}

/** Steam is a shape like any other here: a few balls that print in three steps. */
function puff(): BufferGeometry {
  const ball = (x: number, y: number, z: number, radius: number) =>
    ink(crease(new SphereGeometry(radius, 18, 12).scale(1, 0.86, 1).translate(x, y, z), Math.PI), 'paper', { tone: (at) => at.y * 0.3 });
  return join(ball(0, 0, 0, 1), ball(0.85, 0.12, 0.2, 0.68), ball(-0.8, -0.06, -0.1, 0.6), ball(0.15, 0.5, -0.2, 0.66));
}

export class EndingSet {
  readonly group = new Group();
  readonly #page = new Mesh(sheet(), solid());
  readonly #under = new Mesh(sheet(), solid());
  /** The hall is open towards the audience. From inside, the dark goes on there, and hides the day. */
  readonly #wing = new Mesh(new PlaneGeometry(1000, 400).rotateY(Math.PI / 2).translate(SILL + 0.3, 0, SHED.front + 499), new MeshBasicMaterial({ color: inks.navy.night[1] }));
  /** It is dark in the next shed, on the floor as well. */
  readonly #floor = new Mesh(new PlaneGeometry(90, 60).rotateX(-Math.PI / 2).translate(NEXT_DOOR - 45.5, PAGE.low + 0.2, 0), this.#wing.material);
  readonly #tongue = new Mesh(sheet(), solid());
  readonly #bank = new Mesh(bank(), solid());
  /** The sky over the page, which is seen from inside through the doors alone. */
  readonly #sky = new Mesh(new PlaneGeometry(3200, 320).rotateY(Math.PI / 2).translate(SILL - 700, 105, -1350), new MeshBasicMaterial({ color: inks.signal.day[1] }));
  readonly #rails = new Mesh(rails(), solid());
  readonly #sleepers: InstancedMesh;
  readonly #steam: InstancePool;

  constructor(parent: Object3D) {
    const count = Math.ceil((JOURNEY.whole + 20) / SLEEPER.pitch);
    this.#sleepers = new InstancedMesh(sleeper(), solid(), count);
    this.#sleepers.frustumCulled = false;
    this.group.add(this.#sky, this.#wing, this.#page, this.#under, this.#floor, this.#tongue, this.#bank, this.#rails, this.#sleepers);
    for (const mesh of [this.#page, this.#under, this.#tongue, this.#bank, this.#rails, this.#sleepers]) {
      mesh.receiveShadow = true;
      mesh.castShadow = mesh === this.#bank || mesh === this.#rails || mesh === this.#sleepers;
    }
    this.#steam = new InstancePool(this.group, puff(), solid());
    parent.add(this.group);
  }

  /**
   * `outside` shows the page under the shed as well, `end` is where the bank ends, out there, and
   * with `shades` the steam casts shadows.
   */
  sync(t: number, outside: boolean, end: number, shades: boolean): void {
    lay(this.#page, SILL - WIDE, SILL, PAGE.low, WIDE * 2);
    lay(this.#under, SILL, SILL + WIDE, PAGE.low - 0.02, WIDE * 2);
    this.#under.visible = outside;
    this.#floor.visible = outside && t > BEATS.nextShed;
    this.#wing.visible = this.#sky.visible = !outside;

    const inside = pageInAt(t);
    const reach = SILL + (TONGUE.to - SILL) * inside;
    this.#tongue.visible = inside > 0;
    lay(this.#tongue, SILL - 1, reach, PAGE.low + 0.03, TONGUE.front - TONGUE.back, (TONGUE.front + TONGUE.back) / 2);

    const up = bankUpAt(t);
    const to = Math.min(reach, BANK_TO);
    this.#bank.visible = inside > 0;
    this.#bank.position.set(end, PAGE.low + 0.02, 0);
    this.#bank.scale.set(Math.max(0.01, to - end), Math.max(0.03, (PAGE.bank - PAGE.low - 0.02) * up), 1);

    this.#syncRails(t);
    this.#steam.begin();
    this.#syncSteam(t, shades);
    this.#steam.end();
  }

  #syncRails(t: number): void {
    const head = railheadAt(t);
    const lies = head + FALLS_FOR;
    const some = lies < TRACK.from;
    this.#rails.visible = this.#sleepers.visible = some;
    if (!some) return;
    this.#rails.position.set(lies, TRACK.top - 0.09, TRACK.z);
    this.#rails.scale.set(TRACK.from - lies, 1, 1);
    let count = 0;
    for (let x = SLEEPER.first; x > head && count < this.#sleepers.instanceMatrix.count; x -= SLEEPER.pitch) {
      const fallen = clamp((x - head) / FALLS_FOR);
      // It drops ever faster, and turns level on its way.
      const height = DROP * (1 - fallen * fallen);
      matrix.makeRotationX(0.5 * (1 - fallen) * (count % 2 ? 1 : -1)).setPosition(x, TRACK.top - 0.18 + height, TRACK.z);
      this.#sleepers.setMatrixAt(count++, matrix);
    }
    this.#sleepers.count = count;
    this.#sleepers.instanceMatrix.needsUpdate = true;
  }

  /** One puff for every beat of the wheels, from the doors on. It stays where it was let out, and the train runs on. */
  #syncSteam(t: number, shades: boolean): void {
    const rolled = rolledAt(t);
    const last = Math.floor((rolled - STEAM.from) / STEAM.every);
    for (let i = Math.max(0, last - PUFFS); i <= last; i++) {
      const at = STEAM.from + i * STEAM.every;
      if (at > JOURNEY.whole - JOURNEY.braking) break;
      const age = t - whenRolled(at);
      const u = age / STEAM.lasts;
      if (u >= 1) continue;
      const size = 0.5 + 1.2 * Math.sqrt(u) - 1.7 * Math.max(0, (u - 0.6) / 0.4) ** 1.5;
      if (size <= 0.02) continue;
      const x = LOCOMOTIVE_AT + CHIMNEY.x - at - 1.2 * Math.min(1, age * 2);
      const y = CHIMNEY.y + 0.6 + 2 * Math.sqrt(u);
      matrix.makeRotationY(i * 2.4).scale(scaleOf(size)).setPosition(x, y, TRACK.z - WIND * u * (0.9 + 0.1 * (i % 3)));
      this.#steam.add(matrix, PLAIN_LOOK, shades);
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.#steam.dispose();
    this.#sleepers.dispose();
    this.#wing.material.dispose();
    this.#sky.material.dispose();
    this.group.traverse((mesh) => {
      if (mesh instanceof Mesh) mesh.geometry.dispose();
    });
  }
}

/** Stretches a sheet from one x to another. */
function lay(mesh: Mesh, from: number, to: number, y: number, width: number, z = 0): void {
  mesh.position.set(from, y, z);
  mesh.scale.set(Math.max(0.01, to - from), 1, width);
}

const scale = { x: 1, y: 1, z: 1 };
function scaleOf(size: number) {
  scale.x = scale.y = scale.z = size;
  return scale as import('three').Vector3;
}
