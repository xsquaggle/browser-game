/**
 * The last journey, where something other than the belt rolls. First the works run
 * backwards and the land runs out over the floor. Then a real train leaves, and leads
 * the tune as the belt did all game.
 *
 * The scene says how far it has rolled. Everything else is worked out from that, so the
 * tune can neither run ahead of the train nor fall behind it.
 */
import { CELL_LENGTH } from '../sim/index.ts';
import { Odometer } from './beat/odometer.ts';
import { BELT, RAILS, knockAt } from './beat/wheels.ts';
import type { Bank } from './engine/bank.ts';
import { Loop } from './engine/loop.ts';
import type { Mixer } from './engine/mixer.ts';
import type { Player } from './engine/player.ts';
import { LEVELS } from './music/conductor.ts';
import { CELLS_PER_BEAT, crossingAt, playCrossing } from './music/crossing.ts';
import { INSTRUMENTS } from './music/instruments/index.ts';
import type { PlannedNote } from './music/parts.ts';
import type { Channel } from './places.ts';

export interface Rolling {
  /** The works running backwards, or a train on rails. */
  on: 'works' | 'rails';
  /** How far it has rolled since it began to move. Only grows, and stays the same while it stands. */
  metres: number;
}

/** As in soundscape.ts: sound follows the picture by this much, and is planned this far ahead. */
const LAG = 0.035;
const AHEAD = 0.14;
/** Cells per second of a train at full steam, and of works running as fast as they can. */
const FULL_SPEED = { works: 30, rails: 14.4 } as const;
/** The engine puffs twice a beat, the first one harder. */
const CELLS_PER_CHUFF = CELLS_PER_BEAT / 2;
const CHUFFS = [1, 0.62, 0.8, 0.62] as const;

export class Journey {
  readonly #context: BaseAudioContext;
  readonly #bank: Bank;
  readonly #mixer: Mixer;
  readonly #player: Player;
  readonly #loops = new Map<string, Loop>();

  #on: Rolling['on'] | null = null;
  #clock = new Odometer(0, 0);
  /** First cell not planned yet. */
  #next = 0;
  #moving = false;
  /** Follows the speed slowly. How far it lags behind says how hard the engine pulls. */
  #settled = 0;
  #lastHeard = 0;
  #bar: { index: number; notes: PlannedNote[] } = { index: -1, notes: [] };

  constructor(context: BaseAudioContext, bank: Bank, mixer: Mixer, player: Player) {
    this.#context = context;
    this.#bank = bank;
    this.#mixer = mixer;
    this.#player = player;
  }

  /** Cells per second at which the belt runs because of this. */
  get beltSpeed(): number {
    return this.#on === 'works' ? this.#clock.rate : 0;
  }

  /** Called once per frame. */
  hear(rolling: Rolling | undefined, outdoors: number, now: number): void {
    if (rolling) this.#follow(rolling, now);
    else if (this.#on) this.#end();

    const { rate } = this.#clock;
    const share = (on: Rolling['on']) => (this.#on === on ? Math.min(1, rate / FULL_SPEED[on]) : 0);
    this.#loop('paper', 'effects', 0.36 * Math.sqrt(share('works')), 0.75 + 0.5 * share('works'));
    this.#loop('rolling', 'effects', 0.2 * share('rails') ** 0.7, 0.55 + 0.5 * share('rails'));
    this.#loop('country', 'ambience', 0.24 * outdoors, 1);
  }

  #follow({ on, metres }: Rolling, now: number): void {
    const cell = metres / CELL_LENGTH;
    if (on !== this.#on || cell < this.#clock.cell - 1e-6) {
      if (this.#on) this.#end();
      this.#begin(on, cell, now);
      return;
    }
    if (this.#clock.follow(now, cell)) {
      // It was somewhere else a moment ago, such as after a pause.
      this.#next = Math.ceil(cell);
      this.#player.release('music', 0.3);
    }
    const { rate, still } = this.#clock;
    const elapsed = now - this.#lastHeard;
    this.#lastHeard = now;
    this.#settled += (rate - this.#settled) * (1 - Math.exp(-elapsed));

    if (this.#moving && still) this.#stand();
    this.#moving = !still;
    if (still) return;
    const horizon = this.#clock.cellAt(now + AHEAD - LAG);
    for (; this.#next < horizon; this.#next++) {
      const time = this.#clock.timeOf(this.#next) + LAG;
      this.#knock(this.#next, time);
      if (on === 'works') continue;
      if (this.#next % CELLS_PER_CHUFF === 0) this.#chuff(this.#next / CELLS_PER_CHUFF, time);
      this.#playNotes(this.#next, time);
    }
  }

  #begin(on: Rolling['on'], cell: number, now: number): void {
    this.#on = on;
    this.#clock = new Odometer(now, cell);
    this.#next = Math.ceil(cell - 1e-6);
    this.#moving = false;
    this.#settled = 0;
    this.#lastHeard = now;
  }

  /** The scene is over, or was skipped. */
  #end(): void {
    if (this.#on === 'rails') this.#player.release('music', 0.5);
    this.#on = null;
    this.#clock = new Odometer(0, 0);
    this.#moving = false;
  }

  /** The train has come to a stand. The last chord dies away, and the engine breathes out. */
  #stand(): void {
    if (this.#on !== 'rails') return;
    this.#player.release('music', 1.6);
    const steam = this.#bank.recording('chuff', 0);
    if (steam) this.#play(steam, this.#context.currentTime + 0.25, 0.3, { rate: 0.42 });
  }

  #knock(cell: number, time: number): void {
    const track = this.#on === 'works' ? BELT : RAILS;
    const knock = knockAt(track, cell, this.#clock.rate);
    const buffer = knock && this.#bank.recording(track.recording, knock.second ? 1 : 0);
    if (!buffer) return;
    this.#player.play({
      buffer,
      time,
      gain: track.level * knock.strength,
      rate: knock.second ? 1.12 : 1,
      group: 'machines',
      channel: 'effects',
      place: track.place,
    });
  }

  /** The harder the engine pulls, the louder. When it brakes, steam is shut off. */
  #chuff(count: number, time: number): void {
    const { rate } = this.#clock;
    const pull = rate - this.#settled;
    // Nothing takes as much strength as the first turn of the wheels.
    const effort = count === 0 ? 1 : pull < -0.6 ? 0 : Math.min(1, 0.26 + Math.max(0, pull) * 0.9);
    const buffer = this.#bank.recording('chuff', count);
    if (!buffer) return;
    const apart = CELLS_PER_CHUFF / Math.max(0.5, rate);
    const share = Math.min(1, rate / FULL_SPEED.rails);
    this.#play(buffer, time, 0.5 * effort * CHUFFS[count % CHUFFS.length]!, {
      rate: 0.85 + 0.35 * share,
      hold: { seconds: apart * 0.55, release: apart * 0.35 },
    });
  }

  #playNotes(cell: number, time: number): void {
    const { bar, beat } = crossingAt(cell);
    if (this.#bar.index !== bar) this.#bar = { index: bar, notes: playCrossing(bar) };
    const secondsPerBeat = CELLS_PER_BEAT / Math.max(1, this.#clock.rate);
    for (const note of this.#bar.notes) {
      if (note.beat !== beat) continue;
      const found = this.#bank.note(note.instrument, note.midi);
      if (!found) continue;
      const { release } = INSTRUMENTS[note.instrument];
      this.#player.play({
        ...found,
        time,
        gain: LEVELS[note.instrument] * note.strength,
        group: 'music',
        channel: 'music',
        place: note.place,
        pan: note.pan,
        ...(release === null ? {} : { hold: { seconds: note.beats * secondsPerBeat, release } }),
      });
    }
  }

  #play(buffer: AudioBuffer, time: number, gain: number, more: { rate: number; hold?: { seconds: number; release: number } }): void {
    this.#player.play({ buffer, time, gain, group: 'machines', channel: 'effects', place: 'shed', ...more });
  }

  /** Loops are made when they are first needed, because most players never get here. */
  #loop(recording: string, channel: Channel, level: number, rate: number): void {
    let loop = this.#loops.get(recording);
    if (!loop) {
      const buffer = level > 0 && this.#bank.recording(recording);
      if (!buffer) return;
      loop = new Loop(this.#context, this.#mixer, buffer, channel, 'shed');
      this.#loops.set(recording, loop);
    }
    loop.set(level, rate);
  }
}
