/** The levers of the line shafts. Each drives the machines of one run, and is set to slow or to fast. */
import { MAIN, SHAFT_RUNS, fastRuns } from '../sim/index.ts';
import type { Command, CommandResult, DeepReadonly, Machine, ReadonlyState, ShaftRun } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { h, press, replay, setAttribute, setClass } from './dom.ts';
import { fine } from './figures.ts';
import { Forecast, MILLISECONDS, isWorthSaying } from './forecast.ts';
import { refusalText } from './refusals.ts';

const text = labels.shafts;

export interface ShaftLink {
  dispatch(command: Command): CommandResult;
  check(command: Command): CommandResult;
  playCue(name: string): void;
}

/** Whether the player has bought any shaft that could go fast. */
export function hasShafts(state: ReadonlyState): boolean {
  return fastRuns(state).available > 0;
}

/** The shaft beside the rows of one run, with its lever. The shaft turns as fast as the real one, and the lever says what it is set to. */
export class ShaftLever {
  readonly root: HTMLElement;
  readonly run: ShaftRun;
  readonly #link: ShaftLink;
  readonly #button: HTMLButtonElement;
  readonly #forecast = new Forecast();
  #isFast = false;

  /** Null for a run without a shaft, such as those of the mountains. */
  static for(strip: string, run: string, link: ShaftLink, point: (lever: ShaftLever | null) => void): ShaftLever | null {
    return strip === MAIN && (SHAFT_RUNS as readonly string[]).includes(run) ? new ShaftLever(run as ShaftRun, link, point) : null;
  }

  private constructor(run: ShaftRun, link: ShaftLink, point: (lever: ShaftLever | null) => void) {
    this.run = run;
    this.#link = link;
    this.#button = press('gear', () => this.#move(), h('i'), h('i'));
    this.#button.setAttribute('role', 'switch');
    this.#button.setAttribute('aria-label', this.title);
    this.root = h('div', 'shaft', this.#button);
    for (const type of ['pointerenter', 'focus']) this.#button.addEventListener(type, () => point(this));
    // A click takes the focus away again, but the pointer is still there.
    for (const type of ['pointerleave', 'blur']) this.#button.addEventListener(type, () => point(this.#button.matches(':hover') ? this : null));
  }

  get title(): string {
    return fill(text.title, { run: labels.runs.near[this.run] });
  }

  get #command(): Command {
    return { type: 'set-shaft', run: this.run, fast: !this.#isFast };
  }

  /** `isFound` says that no part, and no other shaft, would bring as much as this one if it went fast. */
  update(state: ReadonlyState, isFound: boolean): void {
    const { setFast, fast } = state.shafts[this.run];
    this.#isFast = setFast;
    setAttribute(this.#button, 'aria-checked', String(setFast));
    setClass(this.#button, 'stuck', !this.#link.check(this.#command).ok);
    setClass(this.root, 'fast', fast);
    setClass(this.root, 'found', isFound);
  }

  /** What there is to say about it while the player points at it. Runs the works ahead to find out. */
  sentence(state: ReadonlyState, machines: readonly DeepReadonly<Machine>[]): string {
    const result = this.#link.check(this.#command);
    if (!result.ok) return refusalText(result.reason);
    const driven = machines.filter(({ strip, run }) => strip === MAIN && run === this.run);
    this.#forecast.update(state, this.run, driven, [{ id: 'moved', commands: [this.#command] }], null, MILLISECONDS);
    const moved = this.#forecast.of('moved');
    if (!moved || !isWorthSaying(moved)) return this.#isFast ? text.fast : text.slow;
    return fill(moved.gain > 0 ? text.gain : text.loss, { n: fine(Math.abs(moved.gain)) });
  }

  #move(): void {
    const { ok } = this.#link.dispatch(this.#command);
    this.#link.playCue(ok ? 'lever' : 'refuse');
    if (!ok) replay(this.#button, 'refused');
  }
}
