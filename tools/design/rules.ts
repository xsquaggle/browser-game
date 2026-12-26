/**
 * A headless model of the belt rules, used to test the design before content is built.
 * It is not the game's simulation. It works in whole sections, one step per section of
 * strip that moves, which is coarse enough to try hundreds of thousands of layouts.
 * docs/game-bible.md states the same rules in words.
 */

import { design, list, machineNumbers, number, sceneFares, type Kind } from './content.ts';
import { tuning } from '../../src/content/tuning.ts';

/** What a section can carry. The first two are the ground, the next three stand on it. */
export const FEATURES = ['hill', 'grass', 'trees', 'houses', 'sheep', 'snow'] as const;
const HILL = 0;
const GRASS = 1;
const TREES = 2;
const HOUSES = 3;
const SHEEP = 4;
const SNOW = 5;
const F = FEATURES.length;
const STANDING = 3;

export interface Rules {
  /** Sections per minute one machine can cover. */
  pace: Record<Kind, number>;
  /** Steam each machine draws. */
  steam: Record<Kind, number>;
  /** Seconds a standing thing needs the right way up before it can hang. */
  setSeconds: { trees: number; houses: number; sheep: number };
  /** Sections for which a machine saves up work. */
  store: number;
  /** Share of the setting time that is left under a mallet. */
  mallet: number;
  /** What a thing that still sways counts for, against one that has set. */
  loose: number;
  /** How much faster every machine on a run works when its shaft is fast. */
  fast: number;
  /** Fare for each scene. The key lists what stands on the grass, in FEATURES order. */
  scenes: Record<string, number>;
  /** Fare for a mixture that is not a scene. */
  muddle: number;
  /** Fare for land without grass. */
  bare: number;
  /** Snow multiplies a scene, but hides sheep. */
  snow: number;
  /** Share of a section something must cover to count as part of the scene. */
  present: number;
  /** Fare share when a scene is the same as the one before it, and again if the place looked like that when it was last seen. */
  seen: number;
  /** How much each point of mountain scenery multiplies the scene in front of it. */
  backdrop: number;
  /** Bays either side of a machine that its hoist reaches. */
  reach: number;
  /** The mountain strip moves once for this many moves of the main strip. */
  farRatio: number;
  /** What all passengers of the night carriage pay, against a full train by day. */
  nightPay: number;
  /** Bays that the night carriage takes on the return run. */
  nightBays: number;
}

const { fares, machines, shed } = tuning;

/** The rules as the game's own content files state them. */
export const RULES: Rules = {
  pace: machineNumbers('paceSectionsPerMinute'),
  steam: machineNumbers('steam'),
  setSeconds: {
    trees: number('tree', 'setSeconds'),
    houses: number('house', 'setSeconds'),
    sheep: number('sheep', 'setSeconds'),
  },
  store: machines.chargeMaxSections,
  mallet: number('mallet', 'setSecondsMultiplier'),
  loose: fares.looseShare,
  /** How much more a machine does on a fast shaft. */
  fast: number('shafts', 'paceMultiplier'),
  scenes: sceneFares(),
  muddle: fares.muddle,
  bare: number('blank-ground', 'fare'),
  snow: number('snow', 'fareMultiplier'),
  present: fares.presentShare,
  seen: fares.alreadySeenShare,
  backdrop: fares.backdropPerPoint,
  reach: number('nets', 'hoistReachBays'),
  farRatio: 1 / number('mountain-strip', 'speedShare'),
  nightPay: (number('night-carriage', 'passengers') * number('night-carriage', 'berthMultiplier')) / Math.max(...list<number>('carriage', 'passengers')),
  nightBays: number('night-carriage', 'bays'),
};

/** The hills that the mountain strip arrives with, one digit for each section. */
const WORN_HILLS = String(design('mountain-strip')['wornHills']);

/** Bays across one run of the shed, and how many of them come before the window on the stage. */
export const COLUMNS = shed.baysPerRun;
export const STAGE_BAYS = shed.stageBaysBeforeWindow;

export type Phase = 'stage' | 'undercroft' | 'loop' | 'far';
/** Runs from the top: the stage, the ceiling and floor of the undercroft, the return below. */
export const RUNS = ['stage', 'ceiling', 'floor', 'return'] as const;

interface Place {
  /** Index into RUNS, or -1 on a wheel. */
  run: number;
  column: number;
  upright: boolean;
  /** Where things that fall from here land: a position on the path, or the nets. */
  below: number | 'net' | null;
}

export interface Path {
  phase: Phase;
  loop: boolean;
  places: Place[];
  /** Position where passengers judge a section. */
  window: number;
  /** Positions that can hold a machine. */
  bays: number[];
}

const SMALL_WHEEL = shed.smallWheelSections;
const INNER_WHEEL = shed.innerWheelSections;
const GREAT_WHEEL = shed.greatWheelSections;
const LAST_WHEEL = shed.lastWheelSections;

/**
 * The strip travels floor, ceiling, stage. After the splice it goes on over the Great Wheel,
 * along the return run and back to the floor. The mountain strip is a loop from the start.
 */
export function buildPath(phase: Phase): Path {
  const places: Place[] = [];
  /** Halfway round a wheel the land turns over, or comes back upright. */
  const wheel = (count: number, upright: 'before' | 'after') => {
    for (let i = 0; i < count; i++) {
      const firstHalf = i < Math.floor(count / 2);
      places.push({ run: -1, column: -1, upright: firstHalf === (upright === 'before'), below: null });
    }
  };
  const run = (id: number) => {
    const upright = id === 0 || id === 2;
    for (let i = 0; i < COLUMNS; i++) {
      const column = upright ? i : COLUMNS - 1 - i;
      places.push({ run: id, column, upright, below: id === 3 ? 'net' : null });
    }
  };
  const loop = phase === 'loop' || phase === 'far';
  if (loop) {
    run(3);
    // The mountains have no runs between stage and return, so both their wheels are great ones.
    wheel(phase === 'far' ? GREAT_WHEEL : LAST_WHEEL, 'after');
  }
  if (phase === 'loop' || phase === 'undercroft') {
    run(2);
    wheel(INNER_WHEEL, 'before');
    run(1);
    wheel(SMALL_WHEEL, 'after');
  }
  run(0);
  if (loop) wheel(GREAT_WHEEL, 'before');

  const at = (id: number, column: number) => places.findIndex((p) => p.run === id && p.column === column);
  places.forEach((p, i) => {
    if (p.run === 1) p.below = at(2, p.column);
    // Things that come loose on the inner wheel drop onto the end of the floor below it.
    else if (p.run < 0 && !p.upright && i > 0 && places[i - 1]!.upright)
      p.below = phase === 'far' || i > at(0, 0) ? 'net' : at(2, COLUMNS - 1);
  });
  const bays: number[] = [];
  places.forEach((p, i) => {
    if (p.run > 0 || (p.run === 0 && p.column < STAGE_BAYS)) bays.push(i);
  });
  return { phase, loop, places, window: at(0, shed.windowBay - 1), bays };
}

/** What a feeler looks for: nothing standing, something standing, a hill, or flat ground. */
export const FEELERS = ['feel-clear', 'feel-taken', 'feel-hill', 'feel-flat'] as const;
export const FITTINGS = [...FEELERS, 'mallet', 'plough', 'felt'] as const;
export type Fitting = (typeof FITTINGS)[number];
export const isFeeler = (fit: Fitting): boolean => fit.startsWith('feel-');

export interface Machine {
  kind: Kind;
  at: number;
  /** Eight pegs, one bit each, read by a count of sections that runs on across the splice. */
  pegs: number;
  /** The one mechanical part that a machine has room for. */
  fit?: Fitting;
}

/** Which machines have a use for a part. */
export function takes(kind: Kind, fit: Fitting): boolean {
  switch (fit) {
    case 'mallet': return standingItem[kind] !== undefined;
    case 'felt': return kind === 'shaker';
    case 'plough': return kind === 'crimper';
    default: return kind !== 'crimper';
  }
}

export interface Layout {
  machines: Machine[];
  /** Machines on the mountain strip. */
  far: Machine[];
  /** Sections per minute of the main strip. */
  speed: number;
  /** Runs of the main strip whose shaft is on the fast pulley, one bit each. */
  fast?: number;
  /** Column on the return run at which the night carriage looks at the land. */
  night?: number;
}

/** Columns that the night carriage takes from the return run. */
export const nightTakes = (rules: Rules, night: number | undefined, column: number) =>
  night !== undefined && Math.abs(column - night) <= (rules.nightBays - 1) / 2;

export function canStand(kind: Kind, place: Place): boolean {
  if (place.run < 0) return false;
  if (kind === 'crimper' || kind === 'flocker') return true;
  return kind === 'shaker' ? !place.upright : place.upright;
}

const isFast = (fast: number | undefined, place: Place) => fast !== undefined && place.run >= 0 && ((fast >> place.run) & 1) === 1;

export function steamUsed(rules: Rules, layout: Layout): number {
  let total = 0;
  for (const m of layout.machines) total += rules.steam[m.kind];
  for (const m of layout.far) total += rules.steam[m.kind];
  return total;
}

export interface Scene {
  /** Which things are in it, one bit each. Compare scenes by this. */
  code: number;
  fare: number;
}

/** A scene as it was paid: in full, after repeats along the strip, and after what was seen at the same place before. */
export interface Judged extends Scene {
  full: number;
  varied: number;
}

const SCENE_PARTS = [HILL, TREES, HOUSES, SHEEP];
const BARE = 32;
const SNOWY = 16;

/** Two mixtures that are not scenes look equally muddled, so they share a name. A wood in snow is still that wood. */
export function sceneName(rules: Rules, code: number): string {
  if (code === BARE) return 'bare';
  const parts = SCENE_PARTS.filter((_, bit) => (code >> bit) & 1).map((k) => FEATURES[k]);
  const key = parts.join('+') || 'grass';
  return `${code & SNOWY ? 'snowy ' : ''}${key in rules.scenes ? key : 'muddle'}`;
}

/** Fares by scene code, worked out once per set of rules. */
const fareTables = new WeakMap<Rules, { fares: number[]; same: number[] }>();
function fareTable(rules: Rules) {
  let table = fareTables.get(rules);
  if (!table) {
    const names = Array.from({ length: 32 }, (_, code) => sceneName(rules, code));
    table = {
      fares: names.map((name) => rules.scenes[name.replace('snowy ', '')] ?? rules.muddle),
      same: names.map((name) => names.indexOf(name.replace('snowy ', ''))),
    };
    fareTables.set(rules, table);
  }
  return table;
}

const standingItem: Partial<Record<Kind, number>> = { planter: 0, 'village-press': 1, shepherd: 2 };

/** One strip of land with the machines that work on it. */
export class Strip {
  readonly path: Path;
  machines: Machine[];
  fell = 0;
  shaken = 0;
  landed = 0;
  readonly #rules: Rules;
  readonly #land: Float64Array;
  /** The part of each standing thing that has not set yet, and when it was put there. */
  readonly #fresh: Float64Array;
  readonly #since: Float64Array;
  readonly #count: Int32Array;
  readonly #lastSeen: Int16Array;
  readonly #turnsOver: number[];
  readonly #netted = new Float64Array(COLUMNS * STANDING);
  #charge: number[];
  readonly #pace: number[];
  /** Sections that its hoist may still bring each machine. This fills up at the machine's own pace. */
  readonly #lift: number[];
  #head = 0;
  #steps = 0;
  #now = 0;
  #half = 0;
  #previous = -1;
  #previousNight = -1;
  /** Used again for every section, because millions of them are judged. */
  readonly #judged: Judged = { code: 0, fare: 0, full: 0, varied: 0 };

  constructor(rules: Rules, path: Path, machines: Machine[], fast = 0) {
    const n = path.places.length;
    this.path = path;
    this.machines = machines;
    this.#rules = rules;
    this.#land = new Float64Array(n * F);
    this.#fresh = new Float64Array(n * STANDING);
    this.#since = new Float64Array(n * STANDING);
    this.#count = new Int32Array(n);
    for (let p = 0; p < n; p++) this.#count[p] = -p;
    this.#lastSeen = new Int16Array(n).fill(-1);
    this.#turnsOver = path.places.flatMap((p, i) =>
      !p.upright && path.places[(i + n - 1) % n]!.upright ? [i] : []);
    this.#charge = machines.map(() => 1);
    this.#pace = machines.map((m) => rules.pace[m.kind] * (isFast(fast, path.places[m.at]!) ? rules.fast : 1));
    this.#lift = machines.map(() => 0);
    // The mountains come second-hand, with old hills on them.
    if (path.phase === 'far') for (let p = 0; p < n; p++) this.#land[p * F + HILL] = Number(WORN_HILLS[p]);
  }

  /** Moves the strip on by one section, which takes `seconds`. */
  step(seconds: number): void {
    const n = this.path.places.length;
    this.#steps++;
    this.#now += seconds;
    this.#half = seconds / 2;
    this.#head = (this.#head + 1) % n;
    const first = this.#slot(0);
    if (this.path.loop) {
      this.#count[first]! += n;
    } else {
      this.#count[first] = this.#steps;
      this.#land.fill(0, first * F, first * F + F);
      this.#fresh.fill(0, first * STANDING, (first + 1) * STANDING);
      this.#lastSeen[first] = -1;
    }
    for (const position of this.#turnsOver) this.#turnOver(position);
    for (let i = 0; i < this.machines.length; i++) this.#work(i, seconds);
  }

  /** The fare for the section at the window, with repeats marked down, and what it shows. */
  judge(): Judged {
    const judged = this.#remember(this.#slot(this.path.window), this.#previous);
    this.#previous = judged.code;
    return judged;
  }

  /** The fare for the section at the night carriage, for one of its passengers. */
  judgeNight(column: number): Judged {
    // The return run comes first on the path, and runs from right to left.
    const w = this.#slot(COLUMNS - 1 - column);
    const judged = this.#remember(w, this.#previousNight);
    this.#previousNight = judged.code;
    return judged;
  }

  /** Marks down what is like the section before it, and what this place looked like when it was last seen, by day or by night. */
  #remember(slot: number, before: number): Judged {
    this.#look(slot);
    const { code, full } = this.#judged;
    const { seen } = this.#rules;
    this.#judged.varied = full * (code !== BARE && code === before ? seen : 1);
    this.#judged.fare = this.#judged.varied * (code === this.#lastSeen[slot] ? seen : 1);
    this.#lastSeen[slot] = code;
    return this.#judged;
  }

  #slot(position: number): number {
    const n = this.path.places.length;
    return (((position - this.#head) % n) + n) % n;
  }

  /** Snow slides off, and whatever has not set comes loose. */
  #turnOver(position: number): void {
    const s = this.#slot(position);
    this.#land[s * F + SNOW] = 0;
    for (let k = 0; k < STANDING; k++) {
      const amount = this.#fresh[s * STANDING + k]!;
      if (amount === 0) continue;
      this.#fresh[s * STANDING + k] = 0;
      if (this.#now - this.#since[s * STANDING + k]! >= this.#needed(k)) continue;
      this.#land[s * F + TREES + k]! -= amount;
      this.fell += amount;
      this.#drop(position, k, amount);
    }
  }

  /** The share of a section where this kind of thing stands, but has not set. */
  #swaying(slot: number, item: number): number {
    const i = slot * STANDING + item;
    return this.#now - this.#since[i]! < this.#needed(item) ? this.#fresh[i]! : 0;
  }

  #needed(item: number): number {
    const { trees, houses, sheep } = this.#rules.setSeconds;
    return item === 0 ? trees : item === 1 ? houses : sheep;
  }

  /** What falls lands on whatever is beneath: the net, or grass on the run below. */
  #drop(position: number, item: number, amount: number): void {
    const { below, column } = this.path.places[position]!;
    if (below === 'net') this.#netted[(column < 0 ? COLUMNS - 1 : column) * STANDING + item]! += amount;
    else if (below !== null) this.landed += this.#stand(this.#slot(below), item, amount);
  }

  /** What a plough shoves off lying land goes over the edge and into the nets, once there are any. */
  #shed(position: number, item: number, amount: number): void {
    const { upright, column } = this.path.places[position]!;
    if (!upright) this.#drop(position, item, amount);
    else if (this.path.loop) this.#netted[column * STANDING + item]! += amount;
  }

  /** Stands things on a section where there is grass and room. Returns how much took hold. */
  #stand(s: number, item: number, amount: number, firm = false): number {
    const o = s * F;
    const had = this.#land[o + TREES + item]!;
    const added = Math.min(1 - had, amount * this.#land[o + GRASS]!);
    if (added <= 0) return 0;
    const i = s * STANDING + item;
    const fresh = this.#fresh[i]!;
    // Machines stand in the middle of a bay, half a section before the place where the step ends.
    const since = this.#now + this.#half - (firm ? this.#needed(item) * (1 - this.#rules.mallet) : 0);
    this.#since[i] = (this.#since[i]! * fresh + since * added) / (fresh + added);
    this.#fresh[i] = fresh + added;
    this.#land[o + TREES + item] = had + added;
    return added;
  }

  #work(i: number, seconds: number): void {
    const m = this.machines[i]!;
    const item = standingItem[m.kind];
    const ready = (this.#pace[i]! * seconds) / 60;
    const { store } = this.#rules;
    // It goes on getting ready while a section passes, so only what is left at the end is limited.
    let charge = this.#charge[i]! + ready;
    if (item !== undefined) {
      const lift = Math.min(1, this.#lift[i]! + ready);
      const brought = this.#collect(this.path.places[m.at]!.column, item, Math.max(0, Math.min(lift, store + ready - charge)));
      this.#lift[i] = lift - brought;
      charge += brought;
    }
    const s = this.#slot(m.at);
    const pegged = ((m.pegs >> (((this.#count[s]! % 8) + 8) % 8)) & 1) === 1;
    // The Crimper presses every section: a peg makes a hill, a gap makes it flat. With a plough it goes by its pegs.
    if (!pegged && (m.kind !== 'crimper' || m.fit === 'plough')) {
      this.#charge[i] = Math.min(store, charge);
      return;
    }
    const most = Math.min(1, charge);
    const used = this.#act(m, s, m.fit === undefined ? most : Math.min(most, this.#feel(m, s * F)), pegged);
    this.#charge[i] = Math.min(store, charge - used);
  }

  /** The share of a section's cells on which a feeler lets its machine work. */
  #feel(m: Machine, o: number): number {
    const land = this.#land;
    switch (m.fit) {
      case 'feel-clear': return 1 - Math.max(land[o + TREES]!, land[o + HOUSES]!, land[o + SHEEP]!);
      case 'feel-taken': {
        // Where its own kind of thing stands already, a machine has nothing to do.
        const own = standingItem[m.kind];
        let most = 0;
        for (let k = 0; k < STANDING; k++) if (k !== own) most = Math.max(most, land[o + TREES + k]!);
        return most;
      }
      case 'feel-hill': return land[o + HILL]!;
      case 'feel-flat': return 1 - land[o + HILL]!;
      default: return 1;
    }
  }

  /**
   * Does a machine's work on a section, with enough strokes for `c` of its cells. Returns the
   * strokes used: cells that already have what the machine would add are passed over for free.
   */
  #act(m: Machine, s: number, c: number, pegged: boolean): number {
    const land = this.#land;
    const o = s * F;
    switch (m.kind) {
      case 'crimper': {
        // The rollers lift over cells where anything stands, so land must be cleared first.
        const standing = Math.max(land[o + TREES]!, land[o + HOUSES]!, land[o + SHEEP]!);
        if (m.fit === 'plough') for (let k = 0; k < STANDING; k++) {
          // The blade runs ahead of the rollers and clears every cell, also those that the rollers then miss.
          const amount = land[o + TREES + k]!;
          if (amount === 0) continue;
          land[o + TREES + k] = 0;
          this.#fresh[s * STANDING + k] = 0;
          this.shaken += amount;
          this.#shed(m.at, k, amount);
        }
        const used = m.fit === 'plough' ? c : Math.min(c, 1 - standing);
        land[o + HILL] = land[o + HILL]! * (1 - used) + (pegged ? used : 0);
        land[o + GRASS]! *= 1 - used;
        land[o + SNOW]! *= 1 - used;
        return used;
      }
      case 'flocker':
      case 'weather-loft': {
        const k = m.kind === 'flocker' ? GRASS : SNOW;
        const used = Math.min(c, 1 - land[o + k]!);
        land[o + k]! += used;
        return used;
      }
      case 'village-press':
      case 'planter':
      case 'shepherd': {
        const item = standingItem[m.kind]!;
        const used = Math.min(c, 1 - land[o + TREES + item]!);
        if (m.kind === 'village-press') {
          land[o + TREES]! *= 1 - machines.pressFlattensTrees * used;
          this.#fresh[s * STANDING]! *= 1 - machines.pressFlattensTrees * used;
        }
        // A stroke on land without grass is wasted.
        this.#stand(s, item, used, m.fit === 'mallet');
        return used;
      }
      case 'shaker': {
        // It leaves blank ground: hills, grass and whatever stands there all come off.
        const standing = Math.max(land[o + TREES]!, land[o + HOUSES]!, land[o + SHEEP]!);
        const covered = m.fit === 'felt' ? standing : Math.max(land[o + HILL]!, land[o + GRASS]!, standing);
        if (covered === 0) return 0;
        const used = Math.min(c, covered);
        const share = used / covered;
        if (m.fit !== 'felt') for (const k of [HILL, GRASS, SNOW]) land[o + k]! *= 1 - share;
        for (let k = 0; k < STANDING; k++) {
          const amount = land[o + TREES + k]! * share;
          if (amount === 0) continue;
          land[o + TREES + k]! -= amount;
          this.#fresh[s * STANDING + k]! *= 1 - share;
          this.shaken += amount;
          this.#drop(m.at, k, amount);
        }
        return used;
      }
    }
  }

  /** Takes netted things that a hoist can reach, from this column and the ones beside it. */
  #collect(column: number, item: number, most: number): number {
    let taken = 0;
    const { reach } = this.#rules;
    for (let c = Math.max(0, column - reach); c <= Math.min(COLUMNS - 1, column + reach); c++) {
      const take = Math.min(most - taken, this.#netted[c * STANDING + item]!);
      this.#netted[c * STANDING + item]! -= take;
      taken += take;
    }
    return taken;
  }

  /** Works out which scene a section shows. Amounts are the shares of its cells covered. */
  #look(slot: number): void {
    const { bare, loose, present, snow } = this.#rules;
    const o = slot * F;
    const land = this.#land;
    const judged = this.#judged;
    let cover = land[o + GRASS]!;
    if (cover < present) {
      judged.code = BARE;
      judged.full = bare;
      return;
    }
    const depth = land[o + SNOW]!;
    const snowy = depth >= present;
    let code = snowy ? SNOWY : 0;
    let parts = 1;
    for (let bit = 0; bit < 4; bit++) {
      const amount = land[o + SCENE_PARTS[bit]!]!;
      if (amount < present || (snowy && bit === 3)) continue;
      code |= 1 << bit;
      parts++;
      cover += amount;
      if (bit > 0) cover -= this.#swaying(slot, bit - 1) * (1 - loose);
    }
    const { fares, same } = fareTable(this.#rules);
    const fare = (fares[code]! * cover) / parts;
    judged.code = same[code]!;
    judged.full = snowy ? fare * (1 + (snow - 1) * depth) : fare;
  }
}

export interface Outcome {
  /** Fares per minute for one passenger. */
  fares: number;
  /** Share of all fares that each scene brought in. */
  scenes: Record<string, number>;
  /** Average fare of a section before repeats are marked down. */
  worth: number;
  /** Share of fares kept after repeats along the strip, and after what was seen at the same place before. */
  variety: number;
  novelty: number;
  /** Average multiplier from the mountains. */
  backdrop: number;
  /** Things per section that fell unset, were shaken off, and landed on the run below. */
  fell: number;
  shaken: number;
  landed: number;
  /** Share of the fares that night passengers pay, and what they see. */
  night: number;
  nightScenes: Record<string, number>;
}

const FAR = buildPath('far');

/** Average fare of the mountains alone, by which a mountain layout can be judged separately. */
export function runFar(rules: Rules, machines: Machine[], speed: number): number {
  const strip = new Strip(rules, FAR, machines);
  const n = FAR.places.length;
  let total = 0;
  for (let i = 0; i < n * 7; i++) {
    strip.step((60 * rules.farRatio) / speed);
    const { fare } = strip.judge();
    if (i >= n * 3) total += fare;
  }
  return total / (n * 4);
}

/**
 * What the mountains show at each of their steps. They don't depend on the main strip, and most
 * of the layouts that are compared share the same ones, so the last few hundred are kept.
 */
const seenFar = new WeakMap<Rules, Map<string, Scene[]>>();
function mountains(rules: Rules, machines: Machine[], speed: number, steps: number): Scene[] {
  let known = seenFar.get(rules);
  if (!known) seenFar.set(rules, (known = new Map()));
  const key = `${speed} ${steps} ${machines.map((m) => `${m.kind}${m.at},${m.pegs}`).join(' ')}`;
  let scenes = known.get(key);
  if (scenes) return scenes;
  const strip = new Strip(rules, FAR, machines);
  const seconds = (60 * rules.farRatio) / speed;
  // They move slowly, so they need a longer run-in than the main strip.
  for (let i = 0; i < FAR.places.length * 3; i++) {
    strip.step(seconds);
    strip.judge();
  }
  scenes = Array.from({ length: steps }, () => {
    strip.step(seconds);
    const { code, fare } = strip.judge();
    return { code, fare };
  });
  if (known.size > 400) known.clear();
  known.set(key, scenes);
  return scenes;
}

/** Runs a layout until it is steady, then measures what it earns. */
export function run(rules: Rules, layout: Layout, path: Path, warm: number, measure: number): Outcome {
  const main = new Strip(rules, path, layout.machines, layout.fast);
  const steps = Math.ceil((warm + measure) / rules.farRatio);
  const far = layout.far.length ? mountains(rules, layout.far, layout.speed, steps) : null;
  const seconds = 60 / layout.speed;
  const out: Outcome = {
    fares: 0, scenes: {}, worth: 0, variety: 0, novelty: 0, backdrop: 0, fell: 0, shaken: 0, landed: 0, night: 0, nightScenes: {},
  };
  let behind: Scene = { code: -1, fare: 0 };
  const byScene = new Map<number, number>();
  const atNight = new Map<number, number>();
  let nightly = 0;
  for (let i = 0; i < warm + measure; i++) {
    main.step(seconds);
    if (far && i % rules.farRatio === 0) behind = far[i / rules.farRatio]!;
    const late = layout.night === undefined ? null : main.judgeNight(layout.night);
    const [lateCode, lateFare] = [late?.code ?? 0, (late?.fare ?? 0) * rules.nightPay];
    const front = main.judge();
    if (i < warm) continue;
    if (late) {
      nightly += lateFare;
      atNight.set(lateCode, (atNight.get(lateCode) ?? 0) + lateFare);
    }
    const lift = 1 + rules.backdrop * behind.fare;
    const paid = front.fare * lift;
    out.fares += paid;
    out.worth += front.full;
    out.variety += front.varied;
    out.novelty += front.fare;
    byScene.set(front.code, (byScene.get(front.code) ?? 0) + paid);
  }
  for (const [code, paid] of atNight) out.nightScenes[sceneName(rules, code)] = paid / (nightly || 1);
  for (const [code, paid] of byScene) out.scenes[sceneName(rules, code)] = paid / (out.fares || 1);
  out.backdrop = out.fares / (out.novelty || 1);
  out.night = nightly / (out.fares + nightly || 1);
  out.fares = (out.fares + nightly) * layout.speed / measure;
  out.novelty /= out.variety || 1;
  out.variety /= out.worth || 1;
  out.worth /= measure;
  out.fell = main.fell / (warm + measure);
  out.shaken = main.shaken / (warm + measure);
  out.landed = main.landed / (warm + measure);
  return out;
}
