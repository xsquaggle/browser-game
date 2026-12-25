/**
 * Plays a first run with scripted players on the game's own simulation, and prints when everything happens.
 * Run: node tools/design/playthrough.ts                          a table of all players
 *      node tools/design/playthrough.ts planner|casual|hasty [seed]   one run in detail
 *
 * The players think with the model in rules.ts, as a person pictures what a change would do, and act
 * through the same commands as a real player. They buy whatever pays for itself soonest, then rearrange
 * what they own. They differ in how long they take, how well they arrange things and how often they misjudge.
 */
import {
  isStationOffered, MAIN, machinePrice, mainStrip, MOUNTAINS, nextUnlock, nextUpgrade, Simulation, createState,
  speedLimits, stationPartPrice, steam, TICKS_PER_SECOND, upgradeLevel, type Command,
} from '../../src/sim/index.ts';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { number, type Kind } from './content.ts';
import { MACHINE_PRICE, rulesFor, UPGRADES as LEVELS, type Upgrade } from './economy.ts';
import { buildPath, canStand, RUNS, type Layout, type Machine, type Path, type Rules } from './rules.ts';
import { describe, evaluate, fits, NO_PEGS, pathOf, PLAIN_PEGS, random, variations, type Situation } from './search.ts';

export interface Player {
  name: string;
  /** Layouts tried in the head before settling on one. */
  thought: number;
  /** Seconds to decide on and carry out one purchase. */
  seconds: number;
  /** Chance of taking the second or third best purchase instead of the best. */
  slips: number;
  /** Seconds spent working out the change when the strip becomes a loop. */
  puzzled: number;
}

export const PLAYERS: Record<string, Player> = {
  planner: { name: 'planner', thought: 260, seconds: 7, slips: 0, puzzled: 30 },
  casual: { name: 'casual', thought: 60, seconds: 12, slips: 0.35, puzzled: 75 },
  hasty: { name: 'hasty', thought: 18, seconds: 9, slips: 0.6, puzzled: 60 },
};

/** `income` is what passengers really paid in the last minute. */
export interface Moment { at: number; what: string; income: number }
export interface Run { moments: Moment[]; layouts: string[]; end: number }

interface Offer { what: string; price: number; gain: number; buy: () => void }

/** A machine that stands in the shed. Its id lets a new arrangement be carried out move by move. */
interface Standing extends Machine { id?: number }

const FAR = buildPath('far');
const LONGEST = 90 * 60;

export function play(player: Player, seed: number): Run {
  const rnd = random(seed);
  const sim = new Simulation(createState(seed));
  const moments: Moment[] = [];
  const layouts: string[] = [];
  let layout: Layout = { machines: [], far: [], speed: number('regulator', 'slowestSectionsPerMinute') };

  const { state } = sim;
  const time = () => state.tick / TICKS_PER_SECOND;
  const has = (id: string) => state.unlocked.includes(id);
  const spliced = () => mainStrip(state).joined;
  const level = (u: Upgrade, by = 0) => LEVELS[u].levels[Math.min(state.levels[u] + by, LEVELS[u].levels.length - 1)]!;
  const rules = (extra: Partial<Record<Upgrade, number>> = {}): Rules =>
    rulesFor(state.levels.oil + (extra.oil ?? 0), state.levels.paste + (extra.paste ?? 0));
  const situation = (extra: Partial<Record<Upgrade, number>> = {}): Situation => ({
    name: '',
    phase: spliced() ? 'loop' : has('undercroft') ? 'undercroft' : 'stage',
    steam: level('boiler', extra.boiler ?? 0),
    maxSpeed: level('gearing', extra.gearing ?? 0),
    kinds: state.unlocked.filter((k): k is Kind => k in MACHINE_PRICE),
    pegs: has('peg-drums') ? PLAIN_PEGS : NO_PEGS,
    far: has('mountain-strip'),
    oil: state.levels.oil,
    paste: state.levels.paste,
  });
  const expected = (l: Layout, s = situation(), r = rules()) => evaluate(r, s.phase, l).fares * level('carriage');
  const note = (what: string) =>
    moments.push({ at: time(), what, income: state.recentFares.reduce((sum, paid) => sum + paid, 0) });
  const issue = (command: Command) => {
    const result = sim.dispatch(command);
    if (!result.ok) throw new Error(`${player.name} ${seed} at ${clock(time())}: ${JSON.stringify(command)} was refused, ${result.reason}`);
  };

  /** Pegs of the model as the game wants them. See placed() in real.ts for the turn on return runs. */
  const drum = (m: Machine, path: Path) => {
    const turn = RUNS[path.places[m.at]!.run] === 'return' ? path.places.length : 0;
    return Array.from({ length: 8 }, (_, i) => ((m.pegs >> ((i + turn) % 8)) & 1) === 1);
  };
  const spot = (m: Machine, strip: string, path: Path) => {
    const { run, column } = path.places[m.at]!;
    return { strip, run: RUNS[run]!, bay: column };
  };
  /** Buys whatever is new in a layout and then moves and pegs machines until the shed looks like it. */
  const carryOut = (to: Layout) => {
    if (to.speed < state.regulator) issue({ type: 'set-speed', sectionsPerMinute: to.speed });
    const all = [
      ...to.machines.map((m) => ({ m: m as Standing, strip: MAIN, path: pathOf(situation().phase) })),
      ...to.far.map((m) => ({ m: m as Standing, strip: MOUNTAINS, path: FAR })),
    ];
    const old = all.filter(({ m }) => m.id !== undefined);
    // Swapping can need more than one round, because a machine may not hang where another stood.
    for (let round = 0; round < 4; round++) for (const { m, strip, path } of old) {
      const machine = state.machines.find(({ id }) => id === m.id)!;
      const goal = spot(m, strip, path);
      if (machine.strip !== goal.strip || machine.run !== goal.run || machine.bay !== goal.bay)
        sim.dispatch({ type: 'move', machineId: m.id!, ...goal });
    }
    for (const { m, strip, path } of all) {
      if (m.id === undefined) {
        issue({ type: 'place', kind: m.kind, ...spot(m, strip, path) });
        m.id = state.machines.at(-1)!.id;
      }
      const pegs = drum(m, path);
      const now = state.machines.find(({ id }) => id === m.id)!.pegs;
      if (has('peg-drums') && pegs.some((peg, i) => peg !== now[i])) issue({ type: 'set-pegs', machineId: m.id, pegs });
    }
    if (state.locomotive && to.speed !== state.regulator) {
      const { slowest, fastest } = speedLimits(state);
      issue({ type: 'set-speed', sectionsPerMinute: Math.min(fastest, Math.max(slowest, to.speed)) });
    }
    layout = to;
  };

  /** Rearranges the machines already owned: where they stand, their pegs, and the belt speed. */
  const arrange = (from: Layout, s: Situation, r: Rules, tries: number): { layout: Layout; fares: number } => {
    const { move } = variations(s, rnd, []);
    let best = from;
    let fares = fits(r, s, from) ? evaluate(r, s.phase, from).fares : 0;
    for (let i = 0; i < tries; i++) {
      const l = move(best);
      if (!fits(r, s, l)) continue;
      const f = evaluate(r, s.phase, l).fares;
      if (f > fares) [best, fares] = [l, f];
    }
    return { layout: best, fares };
  };
  /** Tries one more machine in several bays and keeps the best. */
  const withMachine = (kind: Kind, s: Situation, r: Rules, tries: number) => {
    let best: { layout: Layout; fares: number } | null = null;
    const path = pathOf(s.phase);
    const spots = path.bays.filter((at) => canStand(kind, path.places[at]!) && layout.machines.every((m) => m.at !== at));
    for (let i = 0; i < Math.min(6, spots.length); i++) {
      const at = spots[Math.floor(rnd() * spots.length)]!;
      const pegs = s.pegs[Math.floor(rnd() * s.pegs.length)]!;
      const l = { ...layout, machines: [...layout.machines, { kind, at, pegs }] };
      if (!fits(r, s, l)) continue;
      const found = arrange(l, s, r, Math.ceil(tries / 6));
      if (!best || found.fares > best.fares) best = found;
    }
    if (s.far) for (let i = 0; i < 4; i++) {
      const at = FAR.bays[Math.floor(rnd() * FAR.bays.length)]!;
      const pegs = s.pegs[Math.floor(rnd() * s.pegs.length)]!;
      const l = { ...layout, far: [...layout.far, { kind, at, pegs }] };
      if (!fits(r, s, l)) continue;
      const fares = evaluate(r, s.phase, l).fares;
      if (!best || fares > best.fares) best = { layout: l, fares };
    }
    return best;
  };

  /** Lets the game run. The splice may come in the middle, and then the player has something to think about. */
  const wait = (seconds: number) => {
    const before = spliced();
    for (let i = 0; i < seconds; i++) {
      const paid = state.recentFares.reduce((sum, x) => sum + x, 0);
      sim.fastForward(TICKS_PER_SECOND);
      if (spliced() === before) continue;
      moments.push({ at: time(), what: 'the roll runs out', income: paid });
      relearn();
      return;
    }
  };
  /** The same machines in the same bays, but the land comes back. */
  const relearn = () => {
    const [from, to] = [pathOf('undercroft'), pathOf('loop')];
    const machines = layout.machines.map((m) => {
      const { run, column } = from.places[m.at]!;
      return { ...m, at: to.places.findIndex((p) => p.run === run && p.column === column) };
    });
    layout = { ...layout, machines };
    layouts.push(`before rethinking: ${describe('loop', layout)}`);
    // The first lap still shows the old land, and pays double.
    const lap = (to.places.length / state.regulator) * 60;
    sim.fastForward(Math.round((lap + player.puzzled) * TICKS_PER_SECOND));
    note('the second lap, nothing changed');
    const free = withMachine('shaker', situation(), rules(), player.thought);
    const next = arrange(free?.layout ?? layout, situation(), rules(), player.thought * 3);
    carryOut(next.layout);
    sim.fastForward(Math.round(lap * TICKS_PER_SECOND));
    note('rearranged for the loop, one lap later');
  };

  // The first minute: a hand crank, a few coins, two machines, each three seconds after its dust sheet falls.
  const crankUntil = (done: () => boolean) => {
    while (!done()) {
      if (!state.locomotive) issue({ type: 'crank' });
      sim.fastForward(1);
    }
  };
  for (const [kind, at] of [['crimper', 0], ['flocker', 1]] as const) {
    crankUntil(() => has(kind));
    const ready = time() + 3;
    crankUntil(() => time() >= ready);
    carryOut({ ...layout, machines: [...layout.machines, { kind, at, pegs: 255 }], speed: state.regulator });
    note(kind);
  }
  crankUntil(() => state.locomotive);
  note('the locomotive starts');

  while (time() < LONGEST) {
    const s = situation();
    const r = rules();
    const now = expected(layout, s, r);
    const offers: Offer[] = [];
    for (const kind of s.kinds) {
      const found = withMachine(kind, s, r, player.thought / 4);
      if (found) offers.push({
        what: kind,
        price: machinePrice(state, kind),
        gain: found.fares * level('carriage') - now,
        buy: () => carryOut(found.layout),
      });
    }
    for (const id of Object.keys(LEVELS) as Upgrade[]) {
      const step = nextUpgrade(state, id);
      if (!step || step.needs) continue;
      const next = situation({ [id]: 1 });
      const better = rules({ [id]: 1 });
      let gain: number;
      if (id === 'carriage') gain = now * (level(id, 1) / level(id) - 1);
      else {
        // Steam and speed are worth what the next machine would bring with them.
        const joined = id === 'boiler' || id === 'gearing'
          ? s.kinds.map((k) => withMachine(k, next, better, player.thought / 8)?.fares ?? 0) : [];
        const alone = arrange(layout, next, better, player.thought / 4).fares;
        gain = Math.max(alone * level('carriage') - now, (Math.max(0, ...joined) * level('carriage') - now) * 0.7);
      }
      offers.push({ what: `${id} ${state.levels[id] + 1}`, price: step.price, gain, buy: () => issue({ type: 'upgrade', id }) });
    }
    const sheet = nextUnlock(state);
    const part = stationPartPrice(state);
    // Whatever is under the next dust sheet is always tempting, and so is the way to the end.
    if (sheet && !('needs' in sheet && sheet.needs)) offers.push({
      what: `UNLOCK ${sheet.id}`, price: sheet.price, gain: now * 0.35, buy: () => issue({ type: 'unlock', id: sheet.id }),
    });
    if (isStationOffered(state) && part !== null) offers.push({
      what: `STATION part ${state.stationParts + 1}`, price: part, gain: now * 0.2, buy: () => issue({ type: 'build-station-part' }),
    });

    const useful = offers.filter((o) => o.gain > now * 0.005);
    // Time to afford it, plus time to pay it back.
    const cost = (o: Offer) => Math.max(0, o.price - state.money) / now + o.price / o.gain;
    useful.sort((a, b) => cost(a) - cost(b));
    // A slip is a poor buy within easy reach. Nobody saves up for minutes by mistake.
    const near = useful.filter((o) => (o.price - state.money) / now < 1);
    if (!useful.length) {
      wait(10);
      continue;
    }
    const slip = near.length > 0 && rnd() < player.slips;
    const choice = slip ? near[Math.floor(rnd() * Math.min(4, near.length))]! : useful[0]!;
    const wasSpliced = spliced();
    wait(player.seconds);
    while (state.money < choice.price && spliced() === wasSpliced && time() < LONGEST) wait(1);
    if (spliced() !== wasSpliced || time() >= LONGEST) continue;
    choice.buy();
    const settled = arrange(layout, situation(), rules(), player.thought);
    if (settled.fares * level('carriage') > expected(layout)) carryOut(settled.layout);
    note(choice.what);
    if (/undercroft|weather-loft|STATION part 1/.test(choice.what)) layouts.push(`${choice.what}: ${describe(situation().phase, layout)}`);
    if (isStationOffered(state) && stationPartPrice(state) === null) break;
  }
  note('arrival begins');
  const { used, available } = steam(state);
  layouts.push(`at the end, with ${used} of ${available} steam, oil ${state.levels.oil}, paste ${state.levels.paste}, ${upgradeLevel(state, 'carriage')} passengers: ${describe('loop', layout)}`);
  return { moments, layouts, end: time() };
}

export const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, ' ')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The moments that matter for pacing. */
export function summary({ moments, end }: Run): string {
  const when = (what: string) => {
    const m = moments.find((x) => x.what.includes(what));
    return m ? clock(m.at) : '  -  ';
  };
  const marks = ['shepherd', 'peg-drums', 'UNLOCK planter', 'UNLOCK undercroft', 'UNLOCK village', 'mountain', 'runs out', 'UNLOCK weather', 'part 1'];
  const shown = moments.filter((m) => m.at > 60);
  const gaps = shown.map((m, i) => m.at - (shown[i - 1]?.at ?? 60));
  const longest = gaps.indexOf(Math.max(...gaps));
  const dip = moments.findIndex((m) => m.what === 'the roll runs out');
  // The first lap pays double, so what follows the splice counts from the lap after rearranging.
  const [old, later] = [moments[dip]!, moments.slice(dip + 2)];
  const lowest = Math.min(...later.map((m) => m.income));
  const back = later.find((m) => m.income >= old.income);
  return [
    ...marks.map(when), clock(end), `${Math.round(gaps[longest]!)} s for ${shown[longest]!.what}`,
    `${Math.round((lowest / old.income) * 100)}%`, back ? clock(back.at - old.at) : 'never',
  ].join(' | ');
}

if (!isMainThread && workerData && 'player' in workerData) {
  const { player, seed } = workerData as { player: string; seed: number };
  parentPort!.postMessage(summary(play(PLAYERS[player]!, seed)));
} else if (isMainThread && process.argv[1]?.endsWith('playthrough.ts')) {
  const chosen = process.argv[2];
  if (chosen) {
    const { moments, layouts } = play(PLAYERS[chosen]!, Number(process.argv[3] ?? 1));
    for (const m of moments) console.log(`${clock(m.at)}  ${Math.round(m.income).toLocaleString('en').padStart(9)}/min  ${m.what}`);
    for (const l of layouts) console.log(`\n${l}`);
  } else {
    const runs = Object.keys(PLAYERS).flatMap((player) => [1, 2, 3].map((seed) => ({ player, seed })));
    const lines: string[] = [];
    let next = 0;
    const work = async () => {
      while (next < runs.length) {
        const i = next++;
        lines[i] = await new Promise<string>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: runs[i] });
          worker.once('message', resolve);
          worker.once('error', reject);
        });
      }
    };
    await Promise.all(Array.from({ length: availableParallelism() }, work));
    console.log('player | shepherd | pegs | planter | undercroft | press | mountains | roll out | weather | station | arrival | longest wait | lowest after the splice | back to old fares after');
    for (const [i, { player, seed }] of runs.entries()) console.log(`${player} ${seed} | ${lines[i]}`);
  }
}
