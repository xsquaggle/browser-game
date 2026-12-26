import { PerspectiveCamera, Plane, Ray, Raycaster, Vector2, Vector3 } from 'three';
import type { ReadonlyState } from '../sim/index.ts';
import { Builder } from './builder.ts';
import type { BuildStatus } from './builder.ts';
import type { CameraDirector } from './camera/director.ts';
import type { Handle } from './handles.ts';
import type { Chosen } from './night.ts';
import type { Works } from './works.ts';

/** Pixels that the pointer may wander during a click. */
const CLICK_SLOP = 5;
/** Milliseconds within which two clicks are one double click, for nearly everybody. */
const DOUBLE_CLICK = 500;
/** Degrees that the camera swings per pixel. */
const SWING = 0.22;
/** Zoom per pixel of wheel travel. One notch of a common mouse is 100. */
const WHEEL = 0.0016;
/** Per second: the share of the view that keys slide along, degrees they swing, zoom factor. */
const KEYS = { slide: 0.9, swing: 70, zoom: 2.6 };

/** Which way an arrow key carries the machine in hand: right and up. */
const ARROWS: Readonly<Record<string, readonly [right: number, up: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

type Gesture =
  | { type: 'none' }
  | { type: 'press'; machine: Chosen | null }
  | { type: 'pan' }
  | { type: 'carry' }
  | { type: 'orbit' }
  | { type: 'handle'; handle: Handle };

/** Turns mouse and keyboard into camera movement and building. Listens on the canvas. */
export class Controls {
  /** Off while a menu is open. The interface decides. */
  enabled = true;
  /** On while a model on the turntable takes the place of the works. */
  suspended = false;
  /** On while a bay calls the player. A machine held out for it waits there until the pointer moves. */
  offering = false;

  readonly #canvas: HTMLCanvasElement;
  readonly #camera: PerspectiveCamera;
  readonly #director: CameraDirector;
  readonly #builder: Builder;
  readonly #handles: readonly Handle[];
  readonly #held = new Set<string>();
  readonly #pointer = { x: 0, y: 0, over: false };
  readonly #start = { x: 0, y: 0 };
  readonly #speed = { x: 0, y: 0, at: 0 };
  readonly #caster = new Raycaster();
  readonly #spot = new Vector2();
  #gesture: Gesture = { type: 'none' };
  /** What the space bar has been pressed for. Whoever held it down before there was a handle has to press it again. */
  #onSpace: Handle | null = null;
  /** Until the pointer moves again, the arrow keys carry the machine in hand, or it waits. */
  #still = false;
  #tool: BuildStatus['tool'] = 'hand';
  /** When a click last chose another machine. */
  #choseAt = -Infinity;
  #state: ReadonlyState | null = null;
  #works: Works | null = null;

  constructor(canvas: HTMLCanvasElement, camera: PerspectiveCamera, director: CameraDirector, builder: Builder, handles: readonly Handle[] = []) {
    this.#canvas = canvas;
    this.#camera = camera;
    this.#director = director;
    this.#builder = builder;
    this.#handles = handles;
    canvas.addEventListener('pointerdown', this.#down);
    canvas.addEventListener('pointermove', this.#move);
    canvas.addEventListener('pointerup', this.#up);
    canvas.addEventListener('pointercancel', this.#stop);
    canvas.addEventListener('pointerleave', () => (this.#pointer.over = false));
    canvas.addEventListener('dblclick', this.#doubleClick);
    canvas.addEventListener('wheel', this.#wheel, { passive: false });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', this.#keyDown);
    window.addEventListener('keyup', (event) => this.#held.delete(event.code));
    window.addEventListener('blur', this.#stop);
  }

  /** Call once per frame, before the camera moves. */
  update(state: ReadonlyState, works: Works, seconds: number): void {
    this.#state = state;
    this.#works = works;
    if (!this.#active) this.#held.clear();
    this.#useKeys(Math.min(seconds, 0.1));
    this.#useHandle(state, works);
    const { type } = this.#gesture;
    const { tool } = this.#builder.status;
    if (tool === 'hand') this.#still = false;
    else if (this.#tool === 'hand' && this.offering) this.#still = true;
    this.#tool = tool;
    const free = this.#active && this.#pointer.over && !this.#still;
    const aiming = free && this.#director.mode === 'shed' && type !== 'pan' && type !== 'orbit';
    this.#builder.point(state, aiming ? this.#ray() : null);
    this.#canvas.style.cursor = this.#cursor(aiming);
  }

  get #active(): boolean {
    return this.enabled && !this.suspended;
  }

  readonly #down = (event: PointerEvent): void => {
    if (!this.#active || this.#gesture.type !== 'none') return;
    this.#track(event);
    this.#canvas.setPointerCapture(event.pointerId);
    Object.assign(this.#start, { x: event.clientX, y: event.clientY });
    Object.assign(this.#speed, { x: 0, y: 0, at: event.timeStamp });
    const handle = event.button === 0 ? this.#handleUnder() : null;
    if (handle) {
      this.#gesture = { type: 'handle', handle };
      // At once: a quick click is over before the next frame.
      handle.hold(this.#state!, this.#works!, this.#ray());
    } else if (event.button === 0) {
      // Aim now, in case the pointer has jumped since the last frame.
      if (this.#state && this.#director.mode === 'shed') this.#builder.point(this.#state, this.#ray());
      const { tool, hovered } = this.#builder.status;
      this.#gesture = { type: 'press', machine: tool === 'hand' && !this.#builder.peg ? hovered : null };
    } else {
      // Middle or right. It is a click until it moves.
      this.#gesture = { type: 'orbit' };
      event.preventDefault();
    }
  };

  readonly #move = (event: PointerEvent): void => {
    const { x, y } = this.#pointer;
    this.#track(event);
    if (!this.#active) return;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const { mode, free, carriage } = this.#director;
    if (mode === 'carriage') {
      // The picture stands still under a hand that is at work.
      if (this.#gesture.type === 'handle') return;
      const { clientWidth, clientHeight } = this.#canvas;
      carriage.lean((event.offsetX / clientWidth) * 2 - 1, 1 - (event.offsetY / clientHeight) * 2);
      return;
    }

    const wandered = Math.hypot(event.clientX - this.#start.x, event.clientY - this.#start.y) > CLICK_SLOP;
    if (this.#gesture.type === 'press' && wandered) {
      const { machine } = this.#gesture;
      if (machine !== null && this.#state && mode === 'shed') {
        this.#builder.pickUp(this.#state, machine);
        this.#gesture = { type: 'carry' };
      } else {
        this.#gesture = { type: 'pan' };
      }
    }
    if (this.#gesture.type === 'pan') {
      this.#director.takeControl();
      free.drag(dx, dy, this.#canvas.clientHeight);
      const passed = Math.max(1, event.timeStamp - this.#speed.at) / 1000;
      const share = Math.min(1, passed * 25);
      this.#speed.x += (dx / passed - this.#speed.x) * share;
      this.#speed.y += (dy / passed - this.#speed.y) * share;
      this.#speed.at = event.timeStamp;
    }
    if (this.#gesture.type === 'orbit' && wandered) {
      this.#director.takeControl();
      free.orbit(-dx * SWING, dy * SWING);
    }
  };

  readonly #up = (event: PointerEvent): void => {
    this.#track(event);
    const gesture = this.#gesture;
    this.#gesture = { type: 'none' };
    if (!this.#active || !this.#state) return;
    const wandered = Math.hypot(event.clientX - this.#start.x, event.clientY - this.#start.y) > CLICK_SLOP;

    if (gesture.type === 'carry') {
      this.#builder.point(this.#state, this.#ray());
      this.#builder.click(this.#state, false);
      // Dropped where it does not fit: it goes back to where it stood.
      if (this.#builder.status.tool === 'move') this.#builder.cancel();
    } else if (gesture.type === 'pan') {
      // Held still before letting go, it stays where it is.
      if (event.timeStamp - this.#speed.at < 60) this.#director.free.release(this.#speed.x, this.#speed.y, this.#canvas.clientHeight);
    } else if (gesture.type === 'orbit' && !wandered) {
      this.#builder.cancel();
    } else if (gesture.type === 'press') {
      this.#click(event);
    }
  };

  readonly #stop = (): void => {
    if (this.#gesture.type === 'carry') this.#builder.cancel();
    this.#gesture = { type: 'none' };
    this.#held.clear();
  };

  readonly #doubleClick = (): void => {
    if (!this.#active || this.#director.mode !== 'shed' || this.#builder.status.tool !== 'hand') return;
    const point = this.#pointAimedAt();
    if (point) this.#director.free.lookAt(point);
  };

  readonly #wheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (!this.#active) return;
    // Lines and pages, as some browsers and mice report them, in rough pixels.
    const scale = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1;
    // Pinching on a touchpad arrives as a wheel with Ctrl held, in much smaller steps.
    const amount = Math.max(-300, Math.min(300, event.deltaY * scale * (event.ctrlKey ? 6 : 1)));
    if (this.#director.mode === 'carriage') {
      if (amount > 0) this.#director.leaveCarriage();
      return;
    }
    this.#director.takeControl();
    this.#director.free.zoom(Math.exp(amount * WHEEL), this.#pointAimedAt());
    if (event.deltaX !== 0 && !event.shiftKey) this.#director.free.pan((event.deltaX * scale) / 1500, 0);
  };

  readonly #keyDown = (event: KeyboardEvent): void => {
    const { target } = event;
    const typing = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (!this.#active || typing || event.ctrlKey || event.metaKey || event.altKey) return;
    // A button that has the focus keeps the keys that press it.
    const onButton = target instanceof HTMLElement && target.closest('button, a[href], summary, [role]') !== null;
    if (onButton && /^(Tab|Enter|NumpadEnter|Space)$/.test(event.code)) return;

    const { mode, free, carriage } = this.#director;
    const arrow = ARROWS[event.code];
    if (arrow && mode === 'shed' && this.#state && this.#builder.status.tool !== 'hand') {
      // With a machine in hand the arrows carry it. W, A, S and D still move the camera.
      event.preventDefault();
      this.#still = true;
      const bay = this.#builder.step(this.#state, ...arrow);
      if (bay) free.bringIntoView({ x: bay.matrix.elements[12]!, y: bay.matrix.elements[13]! });
      return;
    }
    this.#held.add(event.code);
    // Or the page scrolls.
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat || !this.#state) return;
    if (event.code === 'Space') {
      this.#onSpace = this.#handles.find((handle) => handle.onSpace && this.#isInReach(handle)) ?? null;
      this.#onSpace?.hold(this.#state, this.#works!, null);
    }

    const number = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (event.code === 'KeyC') {
      if (mode === 'carriage') this.#director.leaveCarriage();
      else this.#director.enterCarriage();
    } else if (event.code === 'Escape') {
      if (mode === 'carriage') this.#director.leaveCarriage();
      else this.#builder.cancel();
    } else if (mode === 'carriage') {
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') carriage.walk(-1);
      if (event.code === 'KeyD' || event.code === 'ArrowRight') carriage.walk(1);
    } else if (mode !== 'shed') {
      return;
    } else if (number) {
      const kind = Builder.kinds()[Number(number[1]) - 1];
      if (kind) this.#builder.choose(kind);
    } else if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      if (this.#builder.status.tool !== 'hand') this.#builder.click(this.#state, event.shiftKey);
    } else if (event.code === 'Home' || event.code === 'KeyH') {
      free.showAll();
    } else if (event.code === 'Delete' || event.code === 'Backspace' || event.code === 'KeyX') {
      this.#builder.remove();
    } else if (event.code === 'KeyM') {
      const { hovered, selected } = this.#builder.status;
      const machine = hovered ?? selected;
      if (machine !== null) this.#builder.pickUp(this.#state, machine);
    } else if (event.code === 'KeyV') {
      const { hovered, selected } = this.#builder.status;
      const kind = this.#state.machines.find(({ id }) => id === (hovered ?? selected))?.kind;
      if (kind) this.#builder.choose(kind);
    }
  };

  #useKeys(seconds: number): void {
    if (this.#director.mode !== 'shed') return;
    const { free } = this.#director;
    const pressed = (...codes: string[]) => (codes.some((code) => this.#held.has(code)) ? 1 : 0);
    const right = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
    const up = pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown');
    const swing = pressed('KeyE') - pressed('KeyQ');
    const nearer = pressed('Equal', 'NumpadAdd') - pressed('Minus', 'NumpadSubtract');
    if (right || up) free.pan(right * KEYS.slide * seconds, up * KEYS.slide * seconds);
    if (swing) free.orbit(swing * KEYS.swing * seconds, 0);
    if (nearer) free.zoom(Math.pow(KEYS.zoom, -nearer * seconds), null);
  }

  /** Works whatever the player holds on to, with the mouse or the space bar. */
  #useHandle(state: ReadonlyState, works: Works): void {
    if (!this.#active) return;
    if (this.#gesture.type === 'handle') {
      const { handle } = this.#gesture;
      if (this.#isInReach(handle)) handle.hold(state, works, this.#ray());
      else this.#gesture = { type: 'none' };
    }
    if (this.#onSpace && this.#held.has('Space') && this.#isInReach(this.#onSpace)) this.#onSpace.hold(state, works, null);
  }

  /** Where the player's hand is on the lever, or null while they have none on it. */
  get grip(): { x: number; z: number } | null {
    if (this.#gesture.type !== 'handle' || !this.#isInReach(this.#gesture.handle)) return null;
    return this.#gesture.handle.grip?.(this.#state!, this.#works!) ?? null;
  }

  #isInReach(handle: Handle): boolean {
    return this.#state !== null && this.#works !== null && this.#director.mode === handle.from && handle.reach(this.#state, this.#works) !== null;
  }

  #handleUnder(): Handle | null {
    const ray = this.#ray();
    return this.#handles.find((handle) => this.#isInReach(handle) && ray.intersectsBox(handle.reach(this.#state!, this.#works!)!)) ?? null;
  }

  #click({ shiftKey: again, timeStamp }: PointerEvent): void {
    if (!this.#state) return;
    if (this.#director.mode === 'shot') this.#director.takeControl();
    if (this.#director.mode !== 'shed') return;
    if (this.#builder.status.tool === 'hand' && this.#aimsAtCarriage()) {
      this.#director.enterCarriage();
      return;
    }
    // The second half of a double click must not turn a peg of the machine that the first one has chosen.
    if (this.#builder.peg && timeStamp - this.#choseAt < DOUBLE_CLICK) return;
    const before = this.#builder.status.selected;
    this.#builder.click(this.#state, again);
    if (this.#builder.status.selected !== before) this.#choseAt = timeStamp;
  }

  #cursor(aiming: boolean): string {
    const { type } = this.#gesture;
    if (type === 'pan' || type === 'carry' || type === 'handle') return 'grabbing';
    if (type === 'orbit') return 'move';
    const handle = this.#active && this.#pointer.over ? this.#handleUnder() : null;
    if (handle) return handle.once ? 'pointer' : 'grab';
    if (!aiming) return 'default';
    const { tool, hovered, spot } = this.#builder.status;
    if (tool !== 'hand') return spot && !spot.fits ? 'not-allowed' : 'copy';
    if (this.#builder.peg || this.#aimsAtCarriage()) return 'pointer';
    return hovered === null ? 'default' : 'grab';
  }

  /** The point of the works, in the plane that they stand in, under the pointer. */
  #pointAimedAt(): Vector3 | null {
    return this.#ray().intersectPlane(new Plane(new Vector3(0, 0, 1), 0), new Vector3());
  }

  #aimsAtCarriage(): boolean {
    if (!this.#works) return false;
    const { min, max } = this.#works.carriage;
    const front = this.#ray().intersectPlane(new Plane(new Vector3(0, 0, 1), -max.z), new Vector3());
    return front !== null && front.x > min.x && front.x < max.x && front.y > min.y && front.y < max.y;
  }

  #ray(): Ray {
    const { clientWidth, clientHeight } = this.#canvas;
    const { left, top } = this.#canvas.getBoundingClientRect();
    this.#spot.set(((this.#pointer.x - left) / clientWidth) * 2 - 1, 1 - ((this.#pointer.y - top) / clientHeight) * 2);
    this.#caster.setFromCamera(this.#spot, this.#camera);
    return this.#caster.ray;
  }

  #track(event: PointerEvent): void {
    this.#pointer.x = event.clientX;
    this.#pointer.y = event.clientY;
    this.#pointer.over = true;
    this.#still = false;
  }
}
