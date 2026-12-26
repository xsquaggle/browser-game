import { CELLS_PER_SECTION, canLetGo, mainStrip, nextUpgrade, secondsToLetGo, speedLimits } from '../sim/index.ts';
import type { Arrival, Command, CommandResult, ReadonlyState } from '../sim/index.ts';
import { h, press, replay, setAttribute, setClass, setText, show } from './dom.ts';
import { pounds } from './figures.ts';
import { drawIcon } from './icon.ts';
import { nameOf } from './names.ts';
import type { Step } from './nudge.ts';
import { fill, labels } from '../words/index.ts';
import { refusalText } from './refusals.ts';
import { drawStation } from './station-picture.ts';

export interface RegulatorLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  tell(text: string): void;
}

const SVG = 'http://www.w3.org/2000/svg';
/** Degrees from upright at which the lever stands at the slowest and at the fastest speed. */
const SWING = 62;
/** And in the notch marked Stop, which is cut once the station is finished. */
const STOP = -81;
const PIVOT = { x: 100, y: 100 };

function draw(name: string, attributes: Record<string, string | number>, parent?: Element): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  parent?.append(element);
  return element;
}

/** The speed lever: a quadrant with a scale, and the speed in figures under it. */
export class Regulator {
  readonly root: HTMLElement;
  readonly #link: RegulatorLink;
  readonly #lever: SVGElement;
  readonly #scale: SVGElement;
  readonly #speed = h('b', 'n');
  readonly #offer: HTMLButtonElement;
  readonly #offerPrice = h('span', 'price n');
  /** Stop, once there is somewhere to stop, and then Let go. */
  readonly #order: HTMLButtonElement;
  readonly #orderName = h('b', 'name');
  /** Between the two: how long the belt still runs until the station has come round. */
  readonly #wait = h('b', 'name n');
  readonly #waiting = h('div', 'sheet on-its-way', drawStation(labels.stationParts.length), this.#wait);
  readonly #dial: SVGElement;
  /** The dial alone, without what is offered above it. */
  readonly dial = h('div', 'dial-stand');
  /** The next gearing, while it is on offer. */
  steps: readonly Step[] = [];
  #slowest = 0;
  #fastest = 1;
  #set = 0;
  #drawn = '';
  #dragging = false;
  #arrival: Arrival = 'running';
  #canStop = false;

  constructor(link: RegulatorLink) {
    this.#link = link;
    this.#dial = draw('svg', { viewBox: '0 0 200 116', class: 'dial', role: 'slider', tabindex: 0, 'aria-label': nameOf('regulator') });
    draw('path', { d: `M4 104A96 96 0 0 1 196 104V112H4Z`, class: 'dial-shadow', transform: 'translate(5 4)' }, this.#dial);
    draw('path', { d: `M4 104A96 96 0 0 1 196 104V112H4Z`, class: 'dial-paper' }, this.#dial);
    this.#scale = draw('g', {}, this.#dial);
    this.#lever = draw('g', { class: 'lever' }, this.#dial);
    draw('path', { d: 'M97 100L96 52H104L103 100Z', class: 'lever-arm' }, this.#lever);
    draw('circle', { cx: 100, cy: 48, r: 10, class: 'lever-knob' }, this.#lever);
    draw('path', { d: 'M74 112A26 26 0 0 1 126 112Z', class: 'dial-boss' }, this.#dial);
    draw('circle', { cx: 100, cy: 103, r: 5, class: 'dial-pin' }, this.#dial);

    this.#offer = press('ticket small offer', () => this.#buyGears(), h('span', 'picture', drawIcon('gearing')), h('span', 'text', h('b', 'name', nameOf('gearing')), this.#offerPrice));
    this.#order = press('ticket small offer go order', () => (this.#arrival === 'running' ? this.#stop() : this.#letGo()),
      h('span', 'picture', drawIcon('arrival')), h('span', 'text', this.#orderName));
    this.root = h('section', 'regulator', this.#order, this.#waiting, this.#offer, this.dial, h('div', 'speed', this.#speed, h('small', '', labels.units.speed.replace('{n}', '').trim())));
    this.dial.append(this.#dial);
    this.root.hidden = true;
    this.#listen();
  }

  /** Returns whether it asks for something that comes before anything else. */
  update(state: ReadonlyState): boolean {
    show(this.root, state.locomotive);
    if (!state.locomotive) return false;
    const { slowest, fastest } = speedLimits(state);
    this.#slowest = slowest;
    this.#fastest = fastest;
    this.#set = state.regulator;
    this.#arrival = state.arrival;
    this.#canStop = state.stationParts === labels.stationParts.length;
    const next = nextUpgrade(state, 'gearing');
    this.#drawScale(next && !next.needs ? next.level : fastest);

    const stopping = state.arrival !== 'running';
    const speed = stopping ? (mainStrip(state).speed * 60) / CELLS_PER_SECTION : state.regulator;
    this.#lever.setAttribute('transform', `rotate(${(stopping ? STOP : this.#angleOf(speed)).toFixed(2)} ${PIVOT.x} ${PIVOT.y})`);
    setText(this.#speed, String(Math.round(speed)));
    setAttribute(this.#dial, 'aria-valuenow', String(Math.round(speed)));
    this.#showOrder(state);
    setAttribute(this.#dial, 'aria-valuemin', String(slowest));
    setAttribute(this.#dial, 'aria-valuemax', String(fastest));

    // Offered once the lever has been pushed to its stop.
    const offered = next !== null && !next.needs && !stopping && state.regulator >= fastest - 0.5;
    show(this.#offer, offered);
    this.steps = offered ? [{ key: `gearing ${state.levels.gearing}`, price: next.price, ticket: this.#offer }] : [];
    if (next) {
      setText(this.#offerPrice, pounds(next.price));
      setClass(this.#offer, 'far', next.price > state.money);
      this.#offerShort = next.price - state.money;
    }
    return !this.#order.hidden;
  }

  /** The first Stop is a ticket as well as a notch, because nobody has looked for one until now. */
  #showOrder(state: ReadonlyState): void {
    const letGo = canLetGo(state);
    const before = this.#order.hidden;
    show(this.#order, letGo || (this.#canStop && state.arrival === 'running'));
    const wait = letGo ? null : secondsToLetGo(state);
    show(this.#waiting, wait !== null);
    if (wait !== null) setText(this.#wait, fill(labels.regulator.waiting, { n: Math.ceil(wait) }));
    setText(this.#orderName, letGo ? labels.regulator.letGo : labels.regulator.stop);
    // Whoever has just pressed Stop can press again without looking for the button.
    if (letGo && before) this.#order.focus({ preventScroll: true });
  }

  /** Numbers up to the next gear. What the present one cannot reach is lilac. */
  #drawScale(top: number): void {
    const key = `${this.#slowest}/${this.#fastest}/${top}/${this.#canStop}`;
    if (key === this.#drawn) return;
    this.#drawn = key;
    this.#scale.replaceChildren();
    this.#top = top;
    const at = (degrees: number, r: number) => {
      const angle = (degrees * Math.PI) / 180;
      return { x: PIVOT.x + Math.sin(angle) * r, y: PIVOT.y - Math.cos(angle) * r };
    };
    const point = (speed: number, r: number) => at(this.#angleOf(speed), r);
    if (this.#canStop) {
      const [a, b, c, d] = [at(-93, 92), at(STOP + 10, 92), at(STOP + 10, 44), at(-93, 44)];
      draw('path', { d: `M${a.x} ${a.y}A92 92 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A44 44 0 0 0 ${d.x} ${d.y}Z`, class: 'stop-notch' }, this.#scale);
      const text = at(STOP - 5, 77);
      draw('text', { x: text.x, y: text.y + 5, class: 'mark stop-mark' }, this.#scale).textContent = labels.regulator.stop;
    }
    if (top > this.#fastest) {
      const [a, b] = [point(this.#fastest, 92), point(top, 92)];
      const [c, d] = [point(top, 60), point(this.#fastest, 60)];
      draw('path', { d: `M${a.x} ${a.y}A92 92 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A60 60 0 0 0 ${d.x} ${d.y}Z`, class: 'out-of-reach' }, this.#scale);
    }
    const span = top - this.#slowest;
    const step = span <= 12 ? 2 : span <= 30 ? 5 : span <= 50 ? 10 : 20;
    const marks = [this.#slowest];
    for (let speed = Math.ceil((this.#slowest + step * 0.6) / step) * step; speed < top - step * 0.6; speed += step) marks.push(speed);
    marks.push(top);
    for (const speed of marks) {
      const [from, to, text] = [point(speed, 90), point(speed, 82), point(speed, 72)];
      draw('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, class: 'tick' }, this.#scale);
      draw('text', { x: text.x, y: text.y + 5, class: speed > this.#fastest ? 'mark far' : 'mark' }, this.#scale).textContent = String(speed);
    }
  }
  #top = 1;
  #offerShort = 0;

  #angleOf(speed: number): number {
    const share = (speed - this.#slowest) / Math.max(1, this.#top - this.#slowest);
    return (Math.max(0, Math.min(1, share)) * 2 - 1) * SWING;
  }

  #listen(): void {
    const dial = this.#dial as unknown as HTMLElement;
    const follow = (event: PointerEvent) => {
      const { left, top, width } = dial.getBoundingClientRect();
      const scale = 200 / width;
      const x = (event.clientX - left) * scale - PIVOT.x;
      const y = PIVOT.y - (event.clientY - top) * scale;
      const angle = (Math.atan2(x, Math.max(y, 8)) * 180) / Math.PI;
      const inNotch = angle < (STOP - SWING) / 2;
      if (this.#arrival !== 'running') {
        if (!inNotch) this.#letGo();
        return;
      }
      if (inNotch && this.#canStop) return this.#stop();
      this.#ask(this.#slowest + ((angle / SWING + 1) / 2) * (this.#top - this.#slowest));
    };
    dial.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      this.#dragging = true;
      dial.setPointerCapture(event.pointerId);
      follow(event);
      event.preventDefault();
    });
    dial.addEventListener('pointermove', (event) => this.#dragging && follow(event));
    for (const type of ['pointerup', 'pointercancel'] as const) dial.addEventListener(type, () => (this.#dragging = false));
    dial.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.#ask(this.#set - Math.sign(event.deltaY));
    }, { passive: false });
    dial.addEventListener('keydown', (event) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[event.key];
      const to = event.key === 'Home' ? this.#slowest : event.key === 'End' ? this.#fastest : by ? this.#set + by : null;
      if (to === null) return;
      if (this.#arrival !== 'running') {
        if (to > this.#set) this.#letGo();
      } else if (to < this.#slowest && this.#canStop) this.#stop();
      else this.#ask(to);
      event.preventDefault();
      event.stopPropagation();
    });
  }

  /** Changes the speed by whole miles an hour. Each one is a notch that can be heard. */
  ask(by: number): void {
    this.#ask(this.#set + by);
  }

  #stop(): void {
    if (this.#link.dispatch({ type: 'stop' }).ok) this.#link.playCue('lever');
    this.#order.blur();
  }

  /** Near the station this brings the train in. Before that, the stop is off. */
  #letGo(): void {
    if (this.#link.dispatch({ type: 'let-go' }).ok) this.#link.playCue('lever');
    this.#order.blur();
  }

  #ask(speed: number): void {
    if (this.#arrival !== 'running') return;
    const wanted = Math.max(this.#slowest, Math.min(this.#fastest, Math.round(speed)));
    if (Math.round(speed) > this.#fastest && this.#set >= this.#fastest) replay(this.root, 'at-the-stop');
    if (wanted === this.#set) return;
    const result = this.#link.dispatch({ type: 'set-speed', sectionsPerMinute: wanted });
    if (result.ok) {
      this.#set = wanted;
      this.#link.playCue('lever');
    } else if (!this.root.classList.contains('at-the-stop')) {
      this.#link.playCue('refuse');
      this.#link.tell(refusalText(result.reason));
      replay(this.root, 'at-the-stop');
    }
  }

  #buyGears(): void {
    const result = this.#link.dispatch({ type: 'upgrade', id: 'gearing' });
    if (result.ok) return;
    this.#link.playCue('refuse');
    this.#link.tell(refusalText(result.reason, { short: this.#offerShort }));
  }
}
