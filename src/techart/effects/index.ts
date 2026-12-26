import { Group } from 'three';
import { Falling } from './falling.ts';
import { Fares } from './fares.ts';
import { Snowfall } from './snowfall.ts';
import type { SnowSource } from './snowfall.ts';
import { Splice } from './splice.ts';

export { fallLasts, fallPose, fallTime } from './falling.ts';
export type { Fall, Falling, Landing } from './falling.ts';
export { MOST_COINS, coinLands, fareLasts } from './fares.ts';
export type { Fare } from './fares.ts';
export type { SnowSource } from './snowfall.ts';
export { SPLICE_LASTS, stitchLands } from './splice.ts';

/**
 * Everything that moves through the air. All of it is drawn from the time it began and the time
 * now, in seconds of game time, so pausing pauses it and a jump in time shows the right moment.
 * Nothing is drawn, and no draw call is spent, while nothing happens.
 */
export class Effects {
  /** Add this to the scene. */
  readonly group = new Group();
  /** Not in the group: it is drawn together with what lies in the nets. */
  readonly falling = new Falling();
  readonly fares = new Fares(this.group);
  readonly splice = new Splice(this.group);
  readonly #snowfall = new Snowfall(this.group);

  /** Call it on every frame. `snow` lists the machines that let it snow right now. */
  update(now: number, snow: readonly SnowSource[] = []): void {
    this.fares.update(now);
    this.splice.update(now);
    this.#snowfall.update(now, snow);
  }

  /** Forgets what is in the air, for a new game or a loaded one. */
  clear(): void {
    this.falling.clear();
    this.fares.clear();
    this.splice.clear();
  }

  dispose(): void {
    this.fares.dispose();
    this.splice.dispose();
    this.#snowfall.dispose();
    this.group.removeFromParent();
  }
}
