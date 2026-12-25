import { MathUtils, Vector3 } from 'three';
import type { Works } from '../works.ts';
import { keepClear } from './keep-clear.ts';
import { roomIn } from './margins.ts';
import type { Margins } from './margins.ts';
import { createPose } from './pose.ts';
import type { CameraPose } from './pose.ts';

export const FREE_FOV = 40;
/** Metres from the camera to what it looks at. The most depends on what fits the frame. */
const CLOSEST = 7;
/** Degrees. The camera stays on the audience's side of the works. */
const MOST_YAW = 62;
const LEAST_PITCH = -24;
const MOST_PITCH = 62;
/** How fast the camera closes in on where it should be, per second. */
const FOLLOW = 11;
/** The same when the Undercroft opens and the picture grows with it, which is worth a look. */
const OPEN_UP = 1.3;
/** How fast a throw dies away, per second. */
const FRICTION = 5;
/** Metres of empty shed that may show beside the works. */
const SPARE = 5;
/** And around the whole of them, seen from furthest away. */
const FRAME = 2.5;

/** How fast the picture makes room when the margins change, per second. */
const MAKE_ROOM = 5;

/**
 * The view of everything. `near` is the share of the distance from which all of it fits, and `aside`
 * metres from its middle. Before the Undercroft opens, the camera stands further to the left, where
 * the roll towers and the locomotive shows its face. Art direction chose both.
 */
const OVERVIEW = {
  shut: { yaw: -14, pitch: 3, near: 0.97, aside: -2 },
  open: { yaw: -7, pitch: 5, near: 1, aside: 0 },
};

/** A place on the works, and from how far and which side the camera looks at it. */
interface View {
  x: number;
  y: number;
  distance: number;
  yaw: number;
  pitch: number;
}

/**
 * The player's own camera. It looks at a point on the works, which stand like a wall in the
 * plane z = 0. That point cannot leave the works, so the player cannot get lost.
 */
export class FreeCamera {
  readonly pose: CameraPose = createPose();
  /** Where it is, and where it is going. */
  readonly #now: View = { x: 0, y: 0, distance: 60, yaw: 0, pitch: 0 };
  readonly #goal: View = { ...this.#now };
  /** Metres a second, from letting go in the middle of a drag. */
  readonly #throw = { x: 0, y: 0 };
  /** What is covered now, and what will be. */
  readonly #margins: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
  readonly #marginsGoal: Margins = { ...this.#margins };
  #works: Works | null = null;
  #aspect = 16 / 9;
  #pace = FOLLOW;

  /** Tells it what there is to see. Call when the works or the shape of the window change. */
  fit(works: Works, aspect: number): void {
    const first = this.#works === null;
    if (works === this.#works && aspect === this.#aspect) return;
    const everything = !first && this.#showsAll();
    const openingUp = this.#pace === OPEN_UP || (this.#works?.shut === true && !works.shut);
    this.#works = works;
    this.#aspect = aspect;
    if (first || everything) this.showAll(first);
    if (everything && openingUp) this.#pace = OPEN_UP;
  }

  /** The next works are not these ones grown, but those of another game. It starts from the view of everything. */
  startOver(): void {
    this.#works = null;
  }

  /** Keeps the works out of what covers the edges of the frame. It glides there. */
  setMargins(margins: Readonly<Margins>): void {
    Object.assign(this.#marginsGoal, margins);
  }

  /** Steps back until the whole works fit. */
  showAll(atOnce = false): void {
    this.#pace = FOLLOW;
    if (atOnce) Object.assign(this.#margins, this.#marginsGoal);
    Object.assign(this.#goal, this.#overview());
    this.#throw.x = this.#throw.y = 0;
    if (atOnce) Object.assign(this.#now, this.#goal);
  }

  /** Slides along just far enough to bring a point of the works well into view. */
  bringIntoView({ x, y }: { x: number; y: number }): void {
    this.#pace = FOLLOW;
    const goal = this.#goal;
    const { wide, tall } = this.#reach(goal.distance * 0.75);
    goal.x = MathUtils.clamp(goal.x, x - wide, x + wide);
    goal.y = MathUtils.clamp(goal.y, y - tall, y + tall);
    this.#hold(goal);
  }

  /** Goes to look at a point, from `distance` or from as near as it already is. */
  lookAt(point: { x: number; y: number }, distance = Math.min(this.#goal.distance, 22)): void {
    this.#pace = FOLLOW;
    Object.assign(this.#goal, { x: point.x, y: point.y, distance });
    this.#throw.x = this.#throw.y = 0;
  }

  /** Jumps to the free pose closest to any other pose, so that a scripted move can end in it. */
  takeOver(pose: Readonly<CameraPose>): void {
    const offset = new Vector3().subVectors(pose.eye, pose.target);
    // Follow the line of sight to the plane of the works. A level look along it never arrives.
    const reach = offset.z > 1 ? Math.max(0, pose.eye.z / offset.z) : 1;
    const distance = offset.length() * Math.min(reach, 4);
    const sight = offset.normalize();
    Object.assign(this.#now, {
      x: pose.eye.x - sight.x * distance,
      y: pose.eye.y - sight.y * distance,
      distance,
      yaw: MathUtils.radToDeg(Math.atan2(sight.x, sight.z)),
      pitch: MathUtils.radToDeg(Math.asin(sight.y)),
    });
    this.#hold(this.#now);
    Object.assign(this.#goal, this.#now);
  }

  /** Drags the works by a distance in pixels, exactly under the pointer. */
  drag(dx: number, dy: number, viewHeight: number): void {
    const perPixel = this.#metresPerPixel(viewHeight);
    this.#throw.x = this.#throw.y = 0;
    this.#move(-dx * perPixel, dy * perPixel, true);
  }

  /** Lets go of a drag at a speed in pixels per second. */
  release(vx: number, vy: number, viewHeight: number): void {
    const perPixel = this.#metresPerPixel(viewHeight);
    this.#throw.x = -vx * perPixel;
    this.#throw.y = vy * perPixel;
  }

  /** Slides along the works by a share of what is in view. */
  pan(right: number, up: number): void {
    const height = 2 * this.#goal.distance * Math.tan(MathUtils.degToRad(FREE_FOV / 2));
    this.#move(right * height, up * height, false);
  }

  orbit(yaw: number, pitch: number): void {
    this.#pace = FOLLOW;
    this.#goal.yaw += yaw;
    this.#goal.pitch += pitch;
    this.#hold(this.#goal);
  }

  /**
   * Goes nearer or further: `factor` below 1 is nearer. `around` is the point of the works
   * that stays where it is on screen, usually the one under the pointer.
   */
  zoom(factor: number, around: { x: number; y: number } | null): void {
    this.#pace = FOLLOW;
    const goal = this.#goal;
    const distance = MathUtils.clamp(goal.distance * factor, CLOSEST, this.#farthest());
    if (around) {
      const share = 1 - distance / goal.distance;
      goal.x += (around.x - goal.x) * share;
      goal.y += (around.y - goal.y) * share;
    }
    goal.distance = distance;
    this.#hold(goal);
  }

  update(seconds: number): void {
    this.#makeRoom(seconds);
    const { x, y } = this.#throw;
    if (x !== 0 || y !== 0) {
      this.#move(x * seconds, y * seconds, true);
      const left = Math.exp(-FRICTION * seconds);
      this.#throw.x = Math.abs(x) < 0.05 ? 0 : x * left;
      this.#throw.y = Math.abs(y) < 0.05 ? 0 : y * left;
    }
    this.#hold(this.#goal);
    const share = 1 - Math.exp(-this.#pace * seconds);
    let left = 0;
    for (const key of ['x', 'y', 'distance', 'yaw', 'pitch'] as const) {
      const step = this.#goal[key] - this.#now[key];
      this.#now[key] += step * share;
      left = Math.max(left, Math.abs(step));
    }
    if (left < 0.05) this.#pace = FOLLOW;
    this.#write();
  }

  #makeRoom(seconds: number): void {
    const everything = this.#showsAll();
    const share = 1 - Math.exp(-MAKE_ROOM * seconds);
    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      const left = this.#marginsGoal[side] - this.#margins[side];
      this.#margins[side] += Math.abs(left) < 1e-4 ? left : left * share;
    }
    // Whoever looks at everything goes on doing so.
    if (everything) Object.assign(this.#goal, this.#overview());
  }

  #write(): void {
    const { x, y, distance, yaw, pitch } = this.#now;
    const around = MathUtils.degToRad(yaw);
    const down = MathUtils.degToRad(pitch);
    const { eye, target } = this.pose;
    target.set(x, y, 0);
    eye.set(Math.sin(around) * Math.cos(down), Math.sin(down), Math.cos(around) * Math.cos(down));
    eye.multiplyScalar(distance).add(target);
    this.pose.fov = FREE_FOV;
    const { x: aside, y: above } = roomIn(this.#margins);
    this.pose.shift.x = aside;
    this.pose.shift.y = above;
    if (this.#works) keepClear(this.#works, eye);
  }

  #move(x: number, y: number, atOnce: boolean): void {
    this.#pace = FOLLOW;
    this.#goal.x += x;
    this.#goal.y += y;
    const before = { x: this.#goal.x, y: this.#goal.y };
    this.#hold(this.#goal);
    if (!atOnce) return;
    this.#now.x += x + this.#goal.x - before.x;
    this.#now.y += y + this.#goal.y - before.y;
    this.#hold(this.#now);
  }

  /** Brings a view back within its limits. */
  #hold(view: View): void {
    if (!this.#works) return;
    view.yaw = MathUtils.clamp(view.yaw, -MOST_YAW, MOST_YAW);
    view.pitch = MathUtils.clamp(view.pitch, LEAST_PITCH, MOST_PITCH);
    view.distance = MathUtils.clamp(view.distance, CLOSEST, this.#farthest());

    // The further away, the less room there is to move aside, until only the view of everything is left.
    // However near, the camera looks at the strips or the train and not past them.
    const { bounds, strips, carriage, roof } = this.#works;
    const { wide, tall } = this.#reach(view.distance);
    const middle = this.#overview();
    const left = Math.min(middle.x, Math.max(strips.min.x, bounds.min.x - SPARE + wide));
    const right = Math.max(middle.x, Math.min(strips.max.x, bounds.max.x + SPARE - wide));
    const low = Math.min(middle.y, Math.max(strips.min.y, bounds.min.y - SPARE + tall));
    view.x = MathUtils.clamp(view.x, left, right);
    const beside = Math.max(carriage.min.x - view.x, view.x - carriage.max.x, 0);
    const top = Math.max(strips.max.y, roof - 1 - beside);
    const high = Math.max(middle.y, Math.min(top, bounds.max.y + SPARE - tall));
    view.y = MathUtils.clamp(view.y, low, high);
  }

  #overview(): View {
    if (!this.#works) return { ...this.#goal };
    const { shut, view } = this.#works;
    const { yaw, pitch, aside } = shut ? OVERVIEW.shut : OVERVIEW.open;
    const x = (view.min.x + view.max.x) / 2 + aside;
    const y = (view.min.y + view.max.y) / 2;
    return { x, y, distance: this.#farthest(), yaw, pitch };
  }

  #showsAll(): boolean {
    const all = this.#overview();
    return (Object.keys(all) as (keyof View)[]).every((key) => Math.abs(all[key] - this.#goal[key]) < 0.05);
  }

  /** How far it sees to each side of its target, in the part of the frame that nothing covers. */
  #reach(distance: number): { wide: number; tall: number } {
    const { width, height } = roomIn(this.#margins);
    const half = distance * Math.tan(MathUtils.degToRad(FREE_FOV / 2));
    return { wide: half * this.#aspect * width, tall: half * height };
  }

  /** The distance of the view of everything. The camera goes no further. */
  #farthest(): number {
    if (!this.#works) return 60;
    const { shut, view } = this.#works;
    const { min, max } = view;
    const { near } = shut ? OVERVIEW.shut : OVERVIEW.open;
    const reach = this.#reach(1);
    const tall = (max.y - min.y) / 2 + FRAME;
    const wide = (max.x - min.x) / 2 + FRAME;
    return near * (Math.max(tall / reach.tall, wide / reach.wide) + max.z);
  }

  #metresPerPixel(viewHeight: number): number {
    return (2 * this.#now.distance * Math.tan(MathUtils.degToRad(FREE_FOV / 2))) / viewHeight;
  }
}
