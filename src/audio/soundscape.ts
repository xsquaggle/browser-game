/**
 * Everything the player hears, worked out from the state and events of each frame.
 *
 * All timing comes from the belt. Its place, as the renderer draws it, drives a clock;
 * the clock drives the bars of the tune, the clack of the wheel under the carriage and
 * the moment at which a machine's blow is heard. So the belt is the conductor, and when
 * it stands still there is no beat to play on.
 */
import { CELLS_PER_SECTION, TICKS_PER_SECOND, cellCount, hasArrived, machinePace, speedLimits } from '../sim/index.ts';
import type { MachineBeat, ReadonlyState, SimEvent, ThingFell } from '../sim/index.ts';
import { BeltClock, sameMoment } from './beat/clock.ts';
import { Meter, gearFor } from './beat/meter.ts';
import { BELT, ENGINE, knockAt } from './beat/wheels.ts';
import { cues, machineSounds } from './catalogue.ts';
import type { Bank } from './engine/bank.ts';
import { Loop } from './engine/loop.ts';
import { Mixer } from './engine/mixer.ts';
import { Player } from './engine/player.ts';
import type { Play } from './engine/player.ts';
import { Fittings } from './fittings.ts';
import type { Listener, TuneNote } from './index.ts';
import { Journey } from './journey.ts';
import { JUBILEE_LIFT, LEVELS, WAIT, holdOn, playBar } from './music/conductor.ts';
import type { Factory } from './music/conductor.ts';
import { INSTRUMENTS } from './music/instruments/index.ts';
import type { PlannedNote } from './music/parts.ts';
import { BEATS_PER_BAR, chordAt } from './music/score.ts';
import { chordStep, midiOf } from './music/theory.ts';
import type { Channel, Place } from './places.ts';
import { Reactions } from './reactions.ts';
import type { CueChange } from './reactions.ts';
import type { TunedNote } from './sound.ts';
import { Sleepers } from './sleepers.ts';
import { Spots } from './spots.ts';
import type { Spot, Strip } from './spots.ts';

/** Sound follows the picture by this much, so that a blow is known about before it is due. */
const LAG = 0.035;
/** While the belt only waits for the next turn of the crank, its last notes ring on for this many seconds. */
const RING = 2.4;
/** Below this share of the night carriage, nothing in it is played. */
const HEARD = 0.02;
/** How far ahead the tune is planned. Longer than the longest frame we expect. */
const AHEAD = 0.14;
/** Seconds without a new note after which the melody counts as resting. Its longest notes last about as long. */
const TUNE_ENDS_AFTER = 3;
/** More notes of the melody than are ever planned ahead at once. */
const MELODY_KEPT = 8;
/** A machine that has not struck for this many sections has left the band. */
const LEFT_AFTER_SECTIONS = 10;

/** What nobody sees happen while the picture's belt stands. */
const WITH_THE_BELT: ReadonlySet<SimEvent['type']> = new Set(['machine-beat', 'thing-fell', 'section-seen', 'shaft-changed'] as const);

export class Soundscape {
  readonly mixer: Mixer;
  readonly player: Player;
  readonly #context: BaseAudioContext;
  readonly #bank: Bank;

  readonly #clock = new BeltClock();
  readonly #meter = new Meter();
  /** Second and later strips keep their own time, by strip id. */
  readonly #others = new Map<string, BeltClock>();
  /** Cues that climb: when each was last heard, and how many steps up. */
  readonly #climbs = new Map<string, { time: number; steps: number }>();
  /** First beat and first cell not planned yet. */
  #nextBeat = 0;
  #nextCell = 0;
  #bar: { index: number; notes: PlannedNote[] } | null = null;
  #running = false;
  #hasRun = false;
  /** Cells per second before the brakes took hold. Not known for a game that was loaded while they did. */
  #cruising: number | undefined;
  /** While the belt waits: how many chords have been held, and when the next one is due. */
  #held = { count: 0, next: 0 };
  /** The latest notes of the melody, and those already planned. */
  #melody: { time: number; height: number }[] = [];
  /** Half-tones by which the bar now playing is raised. */
  #lift = 0;

  /** Per kind of machine: when each one last struck, in cells of the main strip. */
  readonly #struck = new Map<string, Map<number, number>>();
  readonly #strikes = new Map<number, number>();
  /** Per machine: when its last strike will be over, and the second blow that it may still bring. */
  readonly #after = new Map<number, { over: number; blow?: Play }>();
  /** Per kind of machine: the last cell that clicked because nothing was ready for it. */
  readonly #missed = new Map<string, number>();
  /** Per machine: when it last pushed something off the land. */
  readonly #shoved = new Map<number, number>();
  /** Blows per second lately. The more there are, the softer each one gets. */
  #density = 0;
  #lastHeard = 0;

  readonly #reactions = new Reactions({
    playCue: (name, change) => this.playCue(name, change),
    panOf: (strip, place) => this.#panAt(strip, place),
  });
  #strips: ReadonlyState['strips'] = [];

  readonly #fittings = new Fittings();
  readonly #journey: Journey;
  readonly #loops = new Map<string, Loop>();
  readonly #spots = new Spots();
  readonly #sleepers = new Sleepers();
  /** How far the ear is in the night carriage and not in that of the day, 0 to 1. */
  #night = 0;
  #listener: Listener = { alpha: 1, inside: 0, position: { x: 0, y: 0, z: 0 }, right: { x: 1, y: 0, z: 0 } };

  constructor(context: BaseAudioContext, bank: Bank) {
    this.#context = context;
    this.#bank = bank;
    this.mixer = new Mixer(context);
    this.player = new Player(context, this.mixer);
    this.#journey = new Journey(context, bank, this.mixer, this.player);
  }

  /** Called once per frame. */
  hear(state: ReadonlyState, events: readonly SimEvent[], listener: Listener): void {
    const now = this.#context.currentTime;
    this.#listener = listener;
    this.#strips = state.strips;
    this.mixer.setInside(listener.inside, this.#nightShare(listener, now));
    this.mixer.setOutdoors(listener.outdoors ?? 0);
    // The next run starts the tune from its first note, as if nothing had been heard yet.
    if (events.some(({ type }) => type === 'run-began')) this.#hasRun = false;

    const still = listener.still ?? false;
    const [main, ...others] = state.strips;
    if (main && !isWindingDown(state)) this.#cruising = main.speed;
    const waits = state.arrival === 'running' && !still;
    if (main) this.#followBelt(main, listener, waits ? RING : 0.5, now);
    for (const strip of others) {
      const clock = this.#others.get(strip.id) ?? new BeltClock();
      this.#others.set(strip.id, clock);
      if (still) clock.follow(now, clock.cellAt(now), 0);
      else clock.follow(now, drawnCell(strip, listener.alpha), strip.moved * TICKS_PER_SECOND);
    }
    if (still) {
      // What is new is only on paper, which is put away, and its chime would ring into the scene. The Undercroft opens in the picture.
      events = events.filter((event) => !WITH_THE_BELT.has(event.type) && (event.type !== 'unlocked' || event.id === 'undercroft'));
      this.#after.clear();
    }

    this.#density *= Math.exp(-(now - this.#lastHeard) / 0.6);
    this.#lastHeard = now;
    for (const event of events) {
      if (event.type === 'machine-beat') this.#hearMachine(event, state);
      else if (event.type === 'thing-fell') this.#hearShove(event, state);
    }
    this.#hearSecondBlows(now);
    this.#reactions.hear(events, state, now);

    this.#journey.hear(listener.rolling, listener.outdoors ?? 0, now);
    if (main) {
      if (this.#running) this.#planAhead(main, state, now);
      else if (this.#hasRun && waits) this.#holdOn(now);
      this.#setLoops(hasArrived(state));
    }
    this.#hearSleepers(state, now);
  }

  /** Glides over once somebody has sat down there, and stays until they are out in the shed again. */
  #nightShare({ inside, seat }: Listener, now: number): number {
    if (seat === 'day' || inside < 0.02) this.#night = 0;
    else if (seat === 'night') this.#night += (1 - this.#night) * (1 - Math.exp(-(now - this.#lastHeard) / 0.35));
    return this.#night;
  }

  #hearSleepers(state: ReadonlyState, now: number): void {
    if (this.#night < HEARD || hasArrived(state)) {
      this.#sleepers.leave();
      return;
    }
    for (const { recording, take, time, strength, rate, pan } of this.#sleepers.breathe(now, AHEAD)) {
      const buffer = this.#bank.recording(recording, take);
      if (!buffer) continue;
      this.player.play({
        buffer, time, rate, pan,
        gain: (recording === 'snore' ? 0.05 : 0.07) * strength,
        group: 'cues',
        channel: 'ambience',
        place: 'berth',
        weight: 0.01,
      });
    }
  }

  playCue(name: string, change: CueChange = {}): void {
    const cue = cues.get(name);
    if (!cue) {
      console.error(`There is no cue "${name}". There are: ${[...cues.keys()].join(', ')}`);
      return;
    }
    const { after = 0, cell, gain = 1, rate = 1, pan = 0 } = change;
    const now = this.#context.currentTime + after;
    const time = cell !== undefined ? this.#timeOf(cell) + after : cue.onBeat && this.#running ? this.#timeOfNextCell(now) : now;
    const common = { group: 'cues', channel: cue.channel, place: cue.place, pan } as const;
    let { steps = 0 } = change;
    if (cue.climbs) {
      const last = this.#climbs.get(name);
      const { within, steps: highest = Infinity } = cue.climbs;
      const climbed = last && time - last.time <= within && last.steps < highest ? last.steps + 1 : 0;
      this.#climbs.set(name, { time, steps: climbed });
      steps += climbed;
    }

    const take = cue.take ?? this.player.counts.played;
    const buffer = cue.recording ? this.#bank.recording(cue.recording, take) : undefined;
    if (buffer) this.player.play({ ...common, buffer, time, gain: cue.level * gain, rate: (cue.rate ?? 1) * rate });
    for (const [i, part] of (cue.parts ?? []).entries()) {
      const more = this.#bank.recording(part.recording, i);
      if (!more) continue;
      const hold = part.lasts === undefined ? {} : { hold: { seconds: part.lasts, release: 0.08 }, ...(part.slowsTo !== undefined && { slowsTo: part.slowsTo }) };
      this.player.play({ ...common, ...hold, buffer: more, time: time + part.after, gain: cue.level * part.level * gain, rate: (part.rate ?? 1) * rate });
    }
    for (const { instrument, line, level, secondsPerBeat = 0.25 } of cue.notes ? [cue.notes].flat() : []) {
      const { release } = INSTRUMENTS[instrument];
      for (const [beat, step, strength, beats] of line) {
        const note = this.#bank.note(instrument, midiOf(step + steps) + this.#lift);
        if (!note) continue;
        this.player.play({
          ...common,
          ...note,
          time: time + beat * secondsPerBeat,
          gain: level * strength * gain,
          ...(release === null || beats === undefined ? {} : { hold: { seconds: beats * secondsPerBeat, release } }),
        });
      }
    }
    if (cue.makeRoom) this.mixer.makeRoom(time, cue.makeRoom);
    if (cue.then) this.playCue(cue.then.cue, { after: after + cue.then.after });
  }

  /** The note of the melody that sounded last. Null while no tune plays. */
  get tune(): TuneNote | null {
    const now = this.#context.currentTime;
    const note = this.#melody.findLast(({ time }) => time <= now);
    if (!this.#running || !note || now - note.time > TUNE_ENDS_AFTER) return null;
    return { height: note.height, secondsAgo: now - note.time };
  }

  setVolume(channel: Channel | 'master', volume: number): void {
    this.mixer.setVolume(channel, volume);
  }

  /** For checks and the listening room. */
  get report() {
    return {
      cellsPerSecond: this.#clock.rate,
      beatsPerMinute: (this.#clock.rate * 60) / this.#meter.cellsPerBeat,
      cellsPerBeat: this.#meter.cellsPerBeat,
      bar: Math.floor(this.#meter.beatAt(this.#clock.cellAt(this.#context.currentTime)) / BEATS_PER_BAR),
      voices: {
        music: this.player.sounding('music'),
        machines: this.player.sounding('machines'),
        cues: this.player.sounding('cues'),
      },
      ...this.player.counts,
    };
  }

  /** `ring` is how many seconds the last notes have when the belt stops. */
  #followBelt(strip: Strip, { alpha, still }: Listener, ring: number, now: number): void {
    const cell = still ? this.#clock.cellAt(now) : drawnCell(strip, alpha);
    const speed = still ? 0 : strip.moved * TICKS_PER_SECOND;
    const jumped = this.#clock.follow(now, cell, speed);
    if (jumped) {
      this.#meter.restart(cell, speed);
      this.#nextBeat = Math.ceil(this.#meter.beatAt(cell) - 1e-6);
      this.#nextCell = Math.ceil(cell);
      this.#bar = null;
      this.#struck.clear();
      this.#melody = [];
      this.player.release('music', 0.2);
    }

    const running = !this.#clock.still;
    if (this.#running && !running) {
      this.player.release('music', ring);
      this.#held = { count: 0, next: now };
    }
    if (!this.#running && running) {
      this.player.release('music', 2);
      const from = this.#clock.cellAt(now);
      if (!this.#hasRun && cell - cellCount(strip) < CELLS_PER_SECTION) {
        this.#meter.begin(from, strip.speed);
        // The first note is a moment late, and must not be missed for that.
        this.#nextBeat = 0;
        this.#nextCell = Math.floor(from);
        this.#bar = null;
        this.#running = this.#hasRun = true;
        return;
      }
      // Standing still has no tempo, so the right one is picked now. The tune goes on where it was if that is the same.
      if (gearFor(strip.speed, this.#meter.cellsPerBeat) !== this.#meter.cellsPerBeat) {
        this.#meter.restart(from, strip.speed);
        this.#nextBeat = 0;
        this.#bar = null;
      }
      // Whatever went by while nothing was planned stays unplayed.
      this.#nextBeat = Math.max(this.#nextBeat, Math.ceil(this.#meter.beatAt(from) * 4 - 1e-6) / 4);
      this.#nextCell = Math.max(this.#nextCell, Math.ceil(from));
    }
    this.#running = running;
    this.#hasRun ||= running;
  }

  #planAhead(strip: Strip, state: ReadonlyState, now: number): void {
    const horizon = this.#clock.cellAt(now + AHEAD - LAG);
    // Towards the station the music runs down with the belt, like a music box.
    this.#meter.follow(horizon, this.#clock.rate, isWindingDown(state));

    for (; this.#nextCell < horizon; this.#nextCell++) {
      this.#clack(this.#nextCell);
      if (state.locomotive) this.#stroke(this.#nextCell);
    }

    const until = this.#meter.beatAt(horizon);
    while (this.#nextBeat < until) {
      const index = Math.floor(this.#nextBeat / BEATS_PER_BAR + 1e-9);
      if (this.#bar?.index !== index) {
        const factory = this.#factory(strip, state);
        this.#bar = { index, notes: playBar(index, factory) };
        this.#lift = factory.jubilee ? JUBILEE_LIFT : 0;
      }
      const barLine = index * BEATS_PER_BAR;
      const to = Math.min(until, barLine + BEATS_PER_BAR);
      for (const note of this.#bar.notes) {
        const beat = barLine + note.beat;
        if (beat >= this.#nextBeat && beat < to) this.#playNote(note, beat);
      }
      this.#nextBeat = to;
    }
  }

  /** Keeps the works from falling silent while the player's hand is off the crank. */
  #holdOn(now: number): void {
    const { count, next } = this.#held;
    if (now < next) return;
    const bar = Math.floor(this.#meter.beatAt(this.#clock.cellAt(now)) / BEATS_PER_BAR + 1e-9);
    // Each chord is held twice, and then the harmony moves on, very slowly.
    for (const note of holdOn(bar + Math.floor(count / 2))) this.#sound(note, now + LAG + note.beat, 1);
    this.#held = { count: count + 1, next: now + WAIT };
  }

  #playNote(note: PlannedNote, beat: number): void {
    const time = this.#clock.timeOf(this.#meter.cellAt(beat)) + LAG;
    if (note.height !== undefined) this.#melody = [...this.#melody.slice(-MELODY_KEPT), { time, height: note.height }];
    this.#sound(note, time, this.#meter.cellsPerBeat / Math.max(0.5, this.#clock.rate));
  }

  #sound(note: PlannedNote, time: number, secondsPerBeat: number): void {
    if (note.place === 'berth' && this.#night < HEARD) return;
    const found = this.#bank.note(note.instrument, note.midi);
    if (!found) return;
    const { release } = INSTRUMENTS[note.instrument];
    this.player.play({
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

  #clack(cell: number): void {
    const knock = knockAt(BELT, cell, this.#clock.rate);
    const buffer = knock && this.#bank.recording(BELT.recording, knock.second ? 1 : 0);
    if (!buffer) return;
    const night = this.#night > 0.5;
    this.player.play({
      buffer,
      time: this.#clock.timeOf(cell) + LAG,
      gain: BELT.level * knock.strength * (night ? 0.35 : 1),
      // The second wheel of each pair is a little lighter, so it knocks a little higher. Through a mattress, both are dull.
      rate: (knock.second ? 1.12 : 1) * (night ? 0.72 : 1),
      group: 'cues',
      channel: 'effects',
      place: night ? 'berth' : BELT.place,
      weight: 0.1,
    });
  }

  /** One piston of the parked locomotive after the other, the near one louder. */
  #stroke(cell: number): void {
    if (cell % ENGINE.every !== 0) return;
    const near = cell % (2 * ENGINE.every) === 0;
    const buffer = this.#bank.recording(ENGINE.recording);
    if (!buffer) return;
    this.player.play({
      buffer,
      time: this.#clock.timeOf(cell) + LAG,
      gain: ENGINE.level * (near ? 1 : 0.6),
      rate: near ? 1 : 0.92,
      group: 'cues',
      channel: 'effects',
      place: 'shed',
      weight: 0.1,
    });
  }

  #hearMachine(event: MachineBeat, state: ReadonlyState): void {
    const sound = machineSounds.get(event.kind);
    const strip = state.strips.find(({ id }) => id === event.strip);
    if (!sound || !strip) return;
    const fitting = this.#fittings.beat(event, state);
    if (!fitting && event.outcome !== 'struck' && event.outcome !== 'busy') return;

    const mainCell = this.#mainCellOf(event, state);
    const spot = this.#spots.of(strip, event.place);
    const distance = this.#distanceGain(spot);
    const common = { group: 'machines', channel: 'effects', place: 'shed', pan: this.#panOf(spot) } as const;
    // The busier the shed, the softer and shorter each blow. That leaves air between them.
    const crowd = 1 / Math.sqrt(1 + this.#density / 12);
    const damped = (buffer: AudioBuffer) => ({ seconds: Math.max(0.09, buffer.duration * crowd), release: 0.05 });

    if (fitting) {
      const buffer = this.#bank.recording(fitting.sound.recording, event.step + event.machineId);
      const time = this.#timeOf(mainCell + sound.strikeAt + fitting.cells) + fitting.seconds;
      if (buffer) this.player.play({ ...common, buffer, time, gain: fitting.sound.level * fitting.gain * distance * crowd, rate: fitting.rate * (0.96 + 0.08 * scatter(event.step, event.machineId)) });
    }

    if (event.outcome === 'busy') {
      const empty = this.#bank.recording('missed', event.bay);
      // Much quieter than a blow, and one click for all machines of a kind: a fast belt can miss a great deal.
      const apart = Math.max(1, Math.round(this.#clock.rate / 6));
      if (empty && mainCell % apart === 0 && this.#missed.get(event.kind) !== mainCell) {
        this.#missed.set(event.kind, mainCell);
        this.player.play({ ...common, buffer: empty, time: this.#timeOf(mainCell + sound.strikeAt), gain: 0.13 * distance * crowd });
      }
      return;
    }
    if (event.outcome !== 'struck') return;

    const lately = this.#struck.get(event.kind) ?? new Map<number, number>();
    this.#struck.set(event.kind, lately.set(event.machineId, mainCell));
    const count = (this.#strikes.get(event.machineId) ?? 0) + 1;
    this.#strikes.set(event.machineId, count);

    const time = this.#timeOf(mainCell + sound.strikeAt);
    /** Cells that it covers in a second. */
    const pace = (machinePace(state, event.kind, event) * CELLS_PER_SECTION) / 60;
    // A machine that has rested can strike again before its last strike is over.
    const before = this.#after.get(event.machineId);

    if (sound.breathesUntil) {
      if (before && time < before.over) return;
      const seconds = sound.breathesUntil / pace;
      this.#after.set(event.machineId, { over: time + seconds });
      const breath = this.#bank.recording(sound.recording, count);
      if (breath) this.player.play({ ...common, buffer: breath, time, gain: sound.level * distance * crowd, hold: { seconds, release: 0.18 }, weight: 1 });
      return;
    }

    this.#after.delete(event.machineId);
    if (before?.blow && before.over < time) this.player.play(before.blow);

    this.#density += 1 / 0.6;
    const cell = mainCell + sound.strikeAt;
    // Never twice the same: another take, slightly higher or lower, slightly louder or softer.
    const change = scatter(event.machineId, event.step);
    const gain = distance * crowd * (0.9 + 0.2 * change);
    const { recording, level } = this.#fittings.replaces(event.machineId, state) ?? sound;
    const buffer = this.#bank.recording(recording, event.step + event.bay);
    const rate = 0.96 + 0.08 * change;
    if (buffer) this.player.play({ ...common, buffer, time, gain: level * gain, rate, hold: damped(buffer) });
    const { second } = sound;
    const other = second && this.#bank.recording(recording, event.step + event.bay + 1);
    if (other) {
      const over = time + second.charge / pace;
      const blow = { ...common, buffer: other, time: over, gain: level * gain * second.strength, rate: rate * second.rate, hold: damped(other) };
      this.#after.set(event.machineId, { over, blow });
    }
    // A strike that took nothing, such as a tree on boards, is only a thud.
    if (sound.note && event.took) this.#playTuned(sound.note, cell, event.bay, gain, common);

    const extra = sound.occasionally;
    if (extra && (count + event.machineId * 5) % extra.every === 0) {
      const voice = this.#bank.recording(extra.recording, count);
      if (voice) this.player.play({ ...common, buffer: voice, time, gain: extra.level * distance, rate: 0.92 + 0.16 * change });
    }
  }

  /** Several things on one cell are one shove. */
  #hearShove(event: ThingFell, state: ReadonlyState): void {
    const found = this.#fittings.shover(event, state);
    const strip = state.strips.find(({ id }) => id === event.strip);
    const now = this.#context.currentTime;
    if (!found || !strip || this.#shoved.get(found.machine.id) === now) return;
    this.#shoved.set(found.machine.id, now);
    const spot = this.#spots.of(strip, event.place);
    const buffer = this.#bank.recording(found.sound.recording, strip.steps);
    if (!buffer) return;
    const crowd = 1 / Math.sqrt(1 + this.#density / 12);
    this.player.play({
      buffer,
      time: now + LAG,
      gain: found.sound.level * this.#distanceGain(spot) * crowd,
      rate: 0.94 + 0.12 * scatter(strip.steps, found.machine.id),
      group: 'machines',
      channel: 'effects',
      place: 'shed',
      pan: this.#panOf(spot),
    });
  }

  /** They are played at the last moment, because the machine may strike again first. */
  #hearSecondBlows(now: number): void {
    for (const [machine, { over, blow }] of this.#after) {
      if (!blow || over > now + LAG) continue;
      this.player.play(blow);
      this.#after.delete(machine);
    }
  }

  /** The note inside a blow. Bays side by side take different notes of the chord, so a row of machines spells it out. */
  #playTuned(
    tuned: TunedNote,
    cell: number,
    bay: number,
    gain: number,
    common: { group: 'machines'; channel: 'effects'; place: 'shed'; pan: number },
  ): void {
    const bar = Math.floor(this.#meter.beatAt(cell) / BEATS_PER_BAR);
    const step = chordStep(chordAt(bar), tuned.from, bay % tuned.spread);
    const note = this.#bank.note(tuned.instrument, midiOf(step) + this.#lift);
    if (!note) return;
    // Damped, or twenty machines would ring over each other and over the tune.
    this.player.play({ ...common, ...note, time: this.#timeOf(cell), gain: tuned.level * gain, hold: { seconds: 0.22, release: 0.12 } });
  }

  /** A blow's place on the main strip. Another strip's blows move to the nearest cell of the main one. */
  #mainCellOf(event: MachineBeat, state: ReadonlyState): number {
    if (event.strip === state.strips[0]?.id) return event.step;
    const clock = this.#others.get(event.strip);
    return clock ? sameMoment(event.step, clock, this.#clock, this.#context.currentTime) : event.step;
  }

  #timeOf(cell: number): number {
    const time = this.#clock.timeOf(cell);
    // The last blow before a stop has no moment of its own any more. It sounds at once.
    return Number.isFinite(time) ? time + LAG : this.#context.currentTime;
  }

  #timeOfNextCell(now: number): number {
    return this.#timeOf(Math.ceil(this.#clock.cellAt(now)));
  }

  #factory(strip: Strip, state: ReadonlyState): Factory {
    const working = new Map<string, number>();
    for (const [kind, machines] of this.#struck) {
      for (const [id, cell] of machines) {
        if (cell < this.#nextCell - LEFT_AFTER_SECTIONS * CELLS_PER_SECTION) machines.delete(id);
      }
      if (machines.size > 0) working.set(kind, machines.size);
    }
    const night = state.night !== null;
    if (isWindingDown(state)) {
      // The band packs up one by one, until only the music box of the first minute is left.
      const share = strip.speed / (this.#cruising ?? (speedLimits(state).fastest * CELLS_PER_SECTION) / 60);
      const staying = [...working].slice(0, Math.floor(working.size * share));
      return { working: new Map(staying), undercroft: share > 0.6, spliced: share > 0.4, jubilee: false, mountains: false, night };
    }
    return {
      working,
      undercroft: strip.path.pieces.filter(({ kind }) => kind === 'run').length > 2,
      spliced: strip.joined,
      jubilee: strip.joined && strip.steps - state.splicedAt < cellCount(strip),
      mountains: state.strips.length > 1,
      night,
    };
  }

  #setLoops(silent: boolean): void {
    const share = Math.min(1, Math.max(this.#clock.rate, this.#journey.beltSpeed) / 12);
    this.#loop('belt', 'effects', 'shed')?.set(0.3 * Math.sqrt(share), 0.7 + 0.6 * share);
    // Once the train has arrived, even the air falls silent.
    this.#loop('shed', 'ambience', 'shed')?.set(silent ? 0 : 0.2, 1, silent ? 0.7 : 0.4);
    this.#loop('carriage', 'ambience', 'carriage')?.set(silent ? 0 : 0.2, 1, silent ? 0.5 : 0.4);
    if (this.#night < HEARD) return;
    // The belt goes by right outside, and the lamps are out.
    this.#loop('belt', 'effects', 'berth')?.set(0.16 * Math.sqrt(share), 0.55 + 0.35 * share);
    this.#loop('carriage', 'ambience', 'berth')?.set(silent ? 0 : 0.1, 0.8, silent ? 0.5 : 0.4);
  }

  #loop(recording: string, channel: Channel, place: Place): Loop | undefined {
    const key = `${recording} ${place}`;
    const known = this.#loops.get(key);
    if (known) return known;
    const buffer = this.#bank.recording(recording);
    if (!buffer) return undefined;
    const loop = new Loop(this.#context, this.mixer, buffer, channel, place);
    this.#loops.set(key, loop);
    return loop;
  }

  #panAt(id: string, place: number): number {
    const strip = this.#strips.find((candidate) => candidate.id === id);
    return strip ? this.#panOf(this.#spots.of(strip, place)) : 0;
  }

  #panOf(spot: Spot): number {
    const { position, right } = this.#listener;
    const to = { x: spot.x - position.x, y: spot.y - position.y, z: spot.z - position.z };
    const across = to.x * right.x + to.y * right.y + to.z * right.z;
    // Never fully to one side, which is unpleasant in headphones.
    return 0.8 * (across / (Math.hypot(to.x, to.y, to.z) + 4));
  }

  #distanceGain(spot: Spot): number {
    const { position } = this.#listener;
    const distance = Math.hypot(spot.x - position.x, spot.y - position.y, spot.z - position.z);
    return Math.min(1.15, 1.3 / (1 + (distance / 45) ** 1.3));
  }
}

/** Where the renderer draws the strip on this frame, in cells since the start. */
function drawnCell({ steps, phase, moved }: Strip, alpha: number): number {
  return steps + phase - moved * (1 - alpha);
}

/** From the first touch of the brake until the belt stands at the station. */
function isWindingDown({ arrival }: ReadonlyState): boolean {
  return arrival === 'braking' || arrival === 'letting-go';
}

/** A number from 0 to 1 that looks random but is the same every time. */
function scatter(a: number, b: number): number {
  const mixed = Math.imul(a * 374_761_393 + b * 668_265_263, 1_274_126_177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 2 ** 32;
}
