import { CircleGeometry, Color, Group, Mesh, Scene } from 'three';
import { crease, ink } from '../models/kit.ts';
import { materialFor } from '../techart/materials.ts';
import { inks } from '../techart/style/inks.ts';
import type { InkName } from '../techart/style/inks.ts';
import { LightRig } from '../techart/style/light-rig.ts';

/**
 * A lit, empty set. The world and the turntable are both built on one, so a model is
 * always judged in the game's own light.
 */
export class Stage {
  readonly scene = new Scene();
  readonly light = new LightRig();
  /** The subject: machines, items, scenery. The blank-frame check looks for this. */
  readonly content = new Group();
  /** Whatever surrounds the subject and would be there without it, such as the ground. */
  readonly backdrop = new Group();
  readonly #floors = new Map<InkName, Mesh>();
  readonly #floorRadius: number;

  constructor(floorRadius: number) {
    this.#floorRadius = floorRadius;
    this.scene.add(this.light.group, this.backdrop, this.content);
    this.setFloor('navy', DARK);
  }

  /** The ink of the bare floor, and the colour behind everything. */
  setFloor(name: InkName, background: string): void {
    let floor = this.#floors.get(name);
    if (!floor) {
      const disc = crease(new CircleGeometry(this.#floorRadius, 48).rotateX(-Math.PI / 2));
      floor = new Mesh(ink(disc, name), materialFor('solid').surface);
      floor.receiveShadow = true;
      this.#floors.set(name, floor);
      this.backdrop.add(floor);
    }
    for (const other of this.#floors.values()) other.visible = other === floor;
    this.scene.background = new Color(background);
  }

  /** Frees what the set itself holds on the graphics card. */
  dispose(): void {
    this.light.dispose();
    for (const floor of this.#floors.values()) floor.geometry.dispose();
  }
}

/** What lies behind the shed's own walls, wherever they leave a gap. */
const DARK = inks.navy.night[1];
