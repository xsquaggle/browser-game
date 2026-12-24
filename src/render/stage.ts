import {
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  Scene,
} from 'three';
import type { Vector3 } from 'three';

/**
 * A lit, empty set. The world and the turntable are both built on one, so a model is
 * always judged in the game's own light.
 *
 * PLACEHOLDER lighting and ground, until the art bible sets them.
 */
export class Stage {
  readonly scene = new Scene();
  /** The subject: machines, items, scenery. The blank-frame check looks for this. */
  readonly content = new Group();
  /** Whatever surrounds the subject and would be there without it, such as the ground. */
  readonly backdrop = new Group();
  readonly #sun = new DirectionalLight('#ffffff', 2.6);

  constructor(groundRadius: number) {
    this.scene.background = new Color('#b9bdc2');

    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.bias = -0.0005;
    this.#sun.shadow.normalBias = 0.02;

    const ground = new Mesh(
      new CircleGeometry(groundRadius, 48).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ color: '#8b8f95' }),
    );
    ground.receiveShadow = true;

    const sky = new HemisphereLight('#ffffff', '#70747a', 1.4);
    this.backdrop.add(ground);
    this.scene.add(this.#sun, this.#sun.target, sky, this.backdrop, this.content);
  }

  /** Points the shadow map at the part of the scene that matters. */
  aimSun(center: Vector3, radius: number): void {
    const { camera } = this.#sun.shadow;
    this.#sun.target.position.copy(center);
    this.#sun.position.set(-0.7, 1, 0.35).normalize().multiplyScalar(radius * 2).add(center);
    camera.left = camera.bottom = -radius;
    camera.right = camera.top = radius;
    camera.near = 0;
    camera.far = radius * 4;
    camera.updateProjectionMatrix();
  }
}
