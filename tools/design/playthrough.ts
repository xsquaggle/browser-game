/**
 * Plays a first run with scripted players on the game's own simulation, and prints when everything happens.
 * Run: node tools/design/playthrough.ts                          a table of all players
 *      node tools/design/playthrough.ts planner|casual|hasty|newcomer [seed]   one run in detail
 *
 * The players think with the model in rules.ts, as a person pictures what a change would do, and act
 * through the same commands as a real player. They buy whatever pays for itself soonest, then rearrange
 * what they own. They differ in how long they take, how well they arrange things and how often they misjudge.
 */
import {
  fastRuns, fittingPrice, fittingsFor, isStationOffered, MAIN, machinePrice, mainStrip, MOUNTAINS, nextUnlock, nextUpgrade, Simulation, createState,
  speedLimits, stationPartPrice, steam, TICKS_PER_SECOND, upgradeLevel, type Command, type Feel,
} from '../../src/sim/index.ts';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { number, type Kind } from './content.ts';
import { FITTING_IDS, MACHINE_PRICE, UPGRADES as LEVELS, type Upgrade } from './economy.ts';
import {
  buildPath, canStand, FEELERS, FITTINGS, isFeeler, RULES, RUNS, takes,
  type Fitting, type Layout, type Machine, type Path,
} from './rules.ts';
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
  /** Set to the pace of the first playtest. */
  newcomer: { name: 'newcomer', thought: 3, seconds: 45, slips: 0.8, puzzled: 300 },
};

/** `income` is what passengers really paid in the last minute. */
export interface Moment { at: number; what: string; income: number }
/** `last` is what stands in the shed at the end. */
export interface Run { moments: Moment[]; layouts: string[]; end: number; last: Layout }

interface Offer { what: string; price: number; gain: number; buy: () => void }

/** A machine that stands in the shed. Its id lets a new arrangement be carried out move by move. */
interface Standing extends Machine { id?: number }

/** The model has a fitting for every setting of a feeler, the game has one feeler. */
const fittingId = (fit: Fitting | undefined): string | null => (fit && FEELERS.some((f) => f === fit) ? 'feeler' : fit ?? null);

const FAR = buildPath('far');
const LONGEST = 90 * 60;

export function play(player: Player, seed: number): Run {
  const rnd = random(seed);
  const sim = new Simulation(createState(seed));
  const moments: Moment[] = [];
  const layouts: string[] = [];
  let rethinkAt = Infinity;
  let layout: Layout = { machines: [], far: [], speed: number('regulator', 'slowestSectionsPerMinute') };

  const { state } = sim;
  const time = () => state.tick / TICKS_PER_SECOND;
  const has = (id: string) => state.unlocked.includes(id);
  const spliced = () => mainStrip(state).joined;
  const level = (u: Upgrade, by = 0) => LEVELS[u].levels[Math.min(state.levels[u] + by, LEVELS[u].levels.length - 1)]!;
  const situation = (extra: Partial<Record<Upgrade, number>> = {}): Situation => ({
    name: '',
    phase: spliced() ? 'loop' : has('undercroft') ? 'undercroft' : 'stage',
    steam: level('boiler', extra.boiler ?? 0),
    maxSpeed: level('gearing', extra.gearing ?? 0),
    kinds: state.unlocked.filter((k): k is Kind => k in MACHINE_PRICE),
    pegs: has('peg-drums') ? PLAIN_PEGS : NO_PEGS,
    far: has('mountain-strip'),
    parts: FITTINGS,
    fittings: Infinity,
    fastRuns: level('shafts', extra.shafts ?? 0),
    night: spliced() && has('night-carriage'),
  });
  const expected = (l: Layout, s = situation()) => evaluate(RULES, s.phase, l).fares * level('carriage');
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
    for (let round = 0; round < 8; round++) for (const { m, strip, path } of old) {
      const machine = state.machines.find(({ id }) => id === m.id)!;
      const goal = spot(m, strip, path);
      if (machine.strip !== goal.strip || machine.run !== goal.run || machine.bay !== goal.bay)
        sim.dispatch({ type: 'move', machineId: m.id!, ...goal });
      if (to.night !== undefined && state.night !== to.night) sim.dispatch({ type: 'hang-night', bay: to.night });
      // Where carriage and machines want each other's bays, the carriage steps aside first.
      if (round > 0 && to.night !== undefined && state.night !== to.night) sim.dispatch({ type: 'hang-night', bay: 1 + Math.floor(rnd() * 8) });
    }
    if (to.night !== undefined && state.night !== to.night) issue({ type: 'hang-night', bay: to.night });
    for (const { m, strip, path } of old) {
      const machine = state.machines.find(({ id }) => id === m.id)!;
      const goal = spot(m, strip, path);
      if (machine.strip !== goal.strip || machine.run !== goal.run || machine.bay !== goal.bay) issue({ type: 'move', machineId: m.id!, ...goal });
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
    // Whatever changes hands is taken off first, so that it can be bought again for the same price.
    const carries = (m: Standing) => state.machines.find(({ id }) => id === m.id)!;
    for (const { m } of all) if (carries(m).fitting && carries(m).fitting !== fittingId(m.fit)) issue({ type: 'fit', machineId: m.id!, id: null });
    for (const { m } of all) if (m.fit) {
      if (!carries(m).fitting) issue({ type: 'fit', machineId: m.id!, id: fittingId(m.fit) });
      if (isFeeler(m.fit)) issue({ type: 'set-feeler', machineId: m.id!, feels: m.fit.replace('feel-', '') as Feel });
    }
    for (const fast of [false, true]) for (const [run, name] of RUNS.entries()) {
      if ((((to.fast ?? 0) >> run) & 1) === Number(fast) && state.shafts[name].setFast !== fast) issue({ type: 'set-shaft', run: name, fast });
    }
    if (state.locomotive && to.speed !== state.regulator) {
      const { slowest, fastest } = speedLimits(state);
      issue({ type: 'set-speed', sectionsPerMinute: Math.min(fastest, Math.max(slowest, to.speed)) });
    }
    layout = to;
  };

  /** Rearranges the machines already owned: where they stand, their pegs, and the belt speed. */
  const arrange = (from: Layout, s: Situation, tries: number): { layout: Layout; fares: number } => {
    const { move } = variations(s, rnd, []);
    let best = from;
    let fares = fits(RULES, s, from) ? evaluate(RULES, s.phase, from).fares : 0;
    for (let i = 0; i < tries; i++) {
      const l = move(best);
      if (!fits(RULES, s, l)) continue;
      const f = evaluate(RULES, s.phase, l).fares;
      if (f > fares) [best, fares] = [l, f];
    }
    return { layout: best, fares };
  };
  /** Tries one more machine in several bays and keeps the best. */
  const withMachine = (kind: Kind, s: Situation, tries: number) => {
    let best: { layout: Layout; fares: number } | null = null;
    const path = pathOf(s.phase);
    const spots = path.bays.filter((at) => canStand(kind, path.places[at]!) && layout.machines.every((m) => m.at !== at));
    for (let i = 0; i < Math.min(6, spots.length); i++) {
      const at = spots[Math.floor(rnd() * spots.length)]!;
      const pegs = s.pegs[Math.floor(rnd() * s.pegs.length)]!;
      const l = { ...layout, machines: [...layout.machines, { kind, at, pegs }] };
      if (!fits(RULES, s, l)) continue;
      const found = arrange(l, s, Math.ceil(tries / 6));
      if (!best || found.fares > best.fares) best = found;
    }
    if (s.far) for (let i = 0; i < 4; i++) {
      const at = FAR.bays[Math.floor(rnd() * FAR.bays.length)]!;
      const pegs = s.pegs[Math.floor(rnd() * s.pegs.length)]!;
      const l = { ...layout, far: [...layout.far, { kind, at, pegs }] };
      if (!fits(RULES, s, l)) continue;
      const fares = evaluate(RULES, s.phase, l).fares;
      if (!best || fares > best.fares) best = { layout: l, fares };
    }
    return best;
  };
  /** Holds a fitting to a few machines, then rearranges around the one where it does most. */
  const withFitting = (id: string, s: Situation, tries: number) => {
    const choices = layout.machines.flatMap((m, i) =>
      FITTINGS.filter((fit) => !m.fit && fittingId(fit) === id && takes(m.kind, fit)).map((fit) => ({ i, fit })));
    let best: { layout: Layout; fares: number } | null = null;
    for (let i = Math.min(choices.length, Math.ceil(tries / 6)); i > 0; i--) {
      const [{ i: at, fit }] = choices.splice(Math.floor(rnd() * choices.length), 1) as [{ i: number; fit: Fitting }];
      const l = { ...layout, machines: layout.machines.map((m, k) => (k === at ? { ...m, fit } : m)) };
      const fares = evaluate(RULES, s.phase, l).fares;
      if (!best || fares > best.fares) best = { layout: l, fares };
    }
    return best && arrange(best.layout, s, tries);
  };
  /** Pictures one more run going fast, whichever of them does most. */
  const withShaft = (s: Situation, tries: number) => {
    const fares = (l: Layout) => evaluate(RULES, s.phase, l).fares;
    const choices = RUNS.flatMap((name, run) => (((layout.fast ?? 0) >> run) & 1 || (s.phase !== 'loop' && name === 'return') ? [] : [run]))
      .map((run) => ({ ...layout, fast: (layout.fast ?? 0) | (1 << run) })).filter((l) => fits(RULES, s, l));
    const [best] = choices.sort((a, b) => fares(b) - fares(a));
    return best ? arrange(best, s, tries) : null;
  };

  /** Pictures the night carriage at every place on the way home, and what could be changed before it. */
  const withNight = (s: Situation, tries: number) => {
    let best: { layout: Layout; fares: number } | null = null;
    const next = { ...s, night: true };
    for (let night = 1; night <= 8; night++) {
      const l = { ...layout, night };
      if (!fits(RULES, next, l)) continue;
      const fares = evaluate(RULES, s.phase, l).fares;
      if (!best || fares > best.fares) best = { layout: l, fares };
    }
    return best && arrange(best.layout, next, tries);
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
    // The first lap still shows the old land, and pays double. The player looks at the new run and hangs the free Shaker.
    sim.fastForward(Math.round((player.puzzled / 2) * TICKS_PER_SECOND));
    const free = withMachine('shaker', situation(), player.thought);
    if (free) carryOut(free.layout);
    note('the free Shaker hangs');
    rethinkAt = state.splicedAt + to.places.length * 8;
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
    if (mainStrip(state).steps >= rethinkAt) {
      // The land comes round again, and what is wrong with it shows.
      rethinkAt = Infinity;
      sim.fastForward(Math.round((player.puzzled / 2) * TICKS_PER_SECOND));
      const next = arrange(layout, situation(), player.thought * 3);
      if (next.fares * level('carriage') > expected(layout)) carryOut(next.layout);
      note('second lap, rearranged for the loop');
    }
    const s = situation();
    const paid = expected(layout, s);
    const offers: Offer[] = [];
    for (const kind of s.kinds) {
      const found = withMachine(kind, s, player.thought / 4);
      if (found) offers.push({
        what: kind,
        price: machinePrice(state, kind),
        gain: found.fares * level('carriage') - paid,
        buy: () => carryOut(found.layout),
      });
    }
    for (const id of FITTING_IDS) {
      if (!layout.machines.some(({ kind }) => fittingsFor(state, kind).some((f) => f.id === id && !f.needs))) continue;
      const found = withFitting(id, s, player.thought / 4);
      if (found) offers.push({
        what: `+ ${id}`,
        price: fittingPrice(state, id),
        gain: found.fares * level('carriage') - paid,
        buy: () => carryOut(found.layout),
      });
    }
    for (const id of Object.keys(LEVELS) as Upgrade[]) {
      const step = nextUpgrade(state, id);
      if (!step || step.needs) continue;
      const next = situation({ [id]: 1 });
      let gain: number;
      if (id === 'carriage') gain = paid * (level(id, 1) / level(id) - 1);
      else if (id === 'shafts') gain = (withShaft(next, player.thought / 4)?.fares ?? 0) * level('carriage') - paid;
      else {
        // Steam and speed are worth what the next machine would bring with them.
        const joined = id === 'boiler' || id === 'gearing'
          ? s.kinds.map((k) => withMachine(k, next, player.thought / 8)?.fares ?? 0) : [];
        const alone = arrange(layout, next, player.thought / 4).fares;
        gain = Math.max(alone * level('carriage') - paid, (Math.max(0, ...joined) * level('carriage') - paid) * 0.7);
      }
      offers.push({ what: `${id} ${state.levels[id] + 1}`, price: step.price, gain, buy: () => issue({ type: 'upgrade', id }) });
    }
    const sheet = nextUnlock(state);
    /** The night carriage needs three free bays beside each other. */
    const hasRoom = (id: string) => {
      const result = sim.check({ type: 'unlock', id });
      return result.ok || result.reason === 'money';
    };
    const tempting = (id: string) => {
      const found = id === 'night-carriage' ? withNight(s, player.thought / 4) : null;
      return {
        gain: found ? Math.max(paid * 0.35, found.fares * level('carriage') - paid) : paid * 0.35,
        buy: () => {
          issue({ type: 'unlock', id });
          if (found) carryOut(found.layout);
          // Its first machine came with the sheet and goes straight from the crane to a bay.
          const first = id in MACHINE_PRICE && withMachine(id as Kind, situation(), player.thought / 4);
          if (first) carryOut(first.layout);
        },
      };
    };
    const part = stationPartPrice(state);
    // Whatever is under the next dust sheet is always tempting, and so is the way to the end.
    if (sheet?.delivered && hasRoom(sheet.id)) offers.push({
      what: `UNLOCK ${sheet.id}`, price: sheet.price, ...tempting(sheet.id),
    });
    if (isStationOffered(state) && part !== null) offers.push({
      what: `STATION part ${state.stationParts + 1}`, price: part, gain: paid * 0.2, buy: () => issue({ type: 'build-station-part' }),
    });

    const useful = offers.filter((o) => o.gain > paid * 0.005);
    // Time to afford it, plus time to pay it back.
    const cost = (o: Offer) => Math.max(0, o.price - state.money) / paid + o.price / o.gain;
    useful.sort((a, b) => cost(a) - cost(b));
    // A slip is a poor buy within easy reach. Nobody saves up for minutes by mistake.
    const near = useful.filter((o) => (o.price - state.money) / paid < 1);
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
    const settled = arrange(fastRuns(state).used < fastRuns(state).available ? withShaft(situation(), 0)?.layout ?? layout : layout, situation(), player.thought);
    if (settled.fares * level('carriage') > expected(layout)) carryOut(settled.layout);
    note(choice.what);
    if (/undercroft|weather-loft|STATION part 1/.test(choice.what)) layouts.push(`${choice.what}: ${describe(situation().phase, layout)}`);
    if (isStationOffered(state) && stationPartPrice(state) === null) break;
  }
  note('arrival begins');
  const { used, available } = steam(state);
  layouts.push(`at the end, with ${used} of ${available} steam, ${upgradeLevel(state, 'carriage')} passengers: ${describe('loop', layout)}`);
  return { moments, layouts, end: time(), last: layout };
}

export const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, ' ')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The moments that matter for pacing. */
export function summary({ moments, end }: Run): string {
  const when = (what: string) => {
    const m = moments.find((x) => x.what.includes(what));
    return m ? clock(m.at) : '  -  ';
  };
  const marks = ['shepherd', 'peg-drums', 'UNLOCK planter', 'UNLOCK undercroft', 'UNLOCK village', 'mountain', 'runs out', 'UNLOCK night', 'UNLOCK weather', 'part 1'];
  const shown = moments.filter((m) => m.at > 60);
  const gaps = shown.map((m, i) => m.at - (shown[i - 1]?.at ?? 60));
  const longest = gaps.indexOf(Math.max(...gaps));
  const dip = moments.findIndex((m) => m.what === 'the roll runs out');
  // The first lap pays double, so what follows the splice counts from the lap after rearranging.
  const [old, later] = [moments[dip]!, moments.slice(dip + 1).filter((m) => m.at > moments[dip]!.at + 240)];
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
    console.log('player | shepherd | pegs | planter | undercroft | press | mountains | roll out | night | weather | station | arrival | longest wait | lowest after the splice | back to old fares after');
    for (const [i, { player, seed }] of runs.entries()) console.log(`${player} ${seed} | ${lines[i]}`);
  }
}
