/**
 * Tries layouts on the game's own simulation instead of the model, which is about two hundred
 * times slower and exactly what the player gets.
 *
 * Run: node tools/design/real.ts [points, e.g. DE] [tries for each layout] [seed]
 * Without tries it compares the reference layouts with what the model expects of them, in seconds. With
 * tries, such as 150, the model first looks for up to 16 clearly different layouts. Each of them is then
 * improved on the real rules, which takes about two minutes for each point.
 */
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import {
  CELLS_PER_SECTION, MAIN, SNOW, Simulation, stateWith, TICKS_PER_SECOND, type Feel, type SectionSeen,
} from '../../src/sim/index.ts';
import { UPGRADES } from './economy.ts';
import { distinct, explore } from './explore.ts';
import {
  buildPath, isFeeler, RULES, RUNS, type Fitting, type Layout, type Machine, type Outcome, type Path,
} from './rules.ts';
import { describe, fits, nicheOf, pathOf, random, variations, type Found, type Situation } from './search.ts';
import { situations } from './situations.ts';

const FAR = buildPath('far');
/** By the time there is a night carriage the train is full. */
const PASSENGERS = UPGRADES.carriage.levels.at(-1)!;
/** The scene names of the model, by manifest id. */
const names = new Map([
  ['scene-meadow', 'grass'], ['scene-downs', 'hill'], ['scene-wood', 'trees'], ['scene-pasture', 'sheep'],
  ['scene-cottages', 'houses'], ['scene-hanger', 'hill+trees'], ['scene-fell', 'hill+sheep'],
  ['scene-parkland', 'trees+sheep'], ['scene-farm', 'houses+sheep'], ['scene-hill-village', 'hill+houses'],
  ['scene-village', 'trees+houses'],
]);

/**
 * The model gives a section its next number as it enters the return run, the game when it leaves
 * it. So the same pegs on a return run have to be turned by the length of the loop.
 */
function placed(machines: Machine[], path: Path) {
  return machines.map(({ kind, at, pegs, fit }) => {
    const { run, column } = path.places[at]!;
    const turn = RUNS[run] === 'return' ? path.places.length : 0;
    return {
      kind,
      run: RUNS[run]!,
      bay: column,
      pegs: Array.from({ length: 8 }, (_, i) => (pegs >> ((i + turn) % 8)) & 1).join(''),
      ...(fit && (isFeeler(fit) ? { fitting: 'feeler', feels: fit.replace('feel-', '') as Feel } : { fitting: fit })),
    };
  });
}

/** What a layout earns for each passenger on the real rules, in the terms of the model. */
export function evaluateReal(s: Situation, layout: Layout): Outcome {
  const path = pathOf(s.phase);
  const sim = new Simulation(stateWith({
    phase: s.phase,
    sectionsPerMinute: layout.speed,
    machines: placed(layout.machines, path),
    mountains: placed(layout.far, FAR),
    ...(layout.night !== undefined && { night: layout.night }),
    fast: RUNS.filter((_, run) => ((layout.fast ?? 0) >> run) & 1),
    levels: {
      carriage: UPGRADES.carriage.prices.length,
      boiler: UPGRADES.boiler.prices.length,
      gearing: UPGRADES.gearing.prices.length,
      shafts: UPGRADES.shafts.prices.length,
    },
  }));
  const ticksPerSection = (60 * TICKS_PER_SECOND) / layout.speed;
  const n = path.places.length;
  // The mountains take four times as long, but they hold still in what they show once they are covered.
  sim.fastForward(Math.ceil(ticksPerSection * Math.max(n * (path.loop ? 3 : 1) + 16, layout.far.length ? FAR.places.length * 8 : 0)));
  sim.takeEvents();
  const measure = path.loop ? n * 4 : 48;
  const seen: SectionSeen[] = [];
  const late: { sight: string; paid: number }[] = [];
  let [fell, shaken, landed] = [0, 0, 0];
  for (let i = 0; i < Math.ceil(ticksPerSection * measure); i++) {
    sim.step();
    for (const event of sim.takeEvents()) {
      if (event.type === 'section-seen' && event.strip === MAIN) seen.push(event);
      if (event.type === 'night-seen') late.push(event);
      if (event.type !== 'thing-fell' || event.strip !== MAIN) continue;
      if (event.cause === 'unset') fell++;
      else shaken++;
      if (event.onto === 'land') landed++;
    }
  }
  const paid = seen.reduce((sum, e) => sum + e.paid, 0);
  const scenes: Record<string, number> = {};
  for (const e of seen) {
    const id = e.sight.replace(SNOW, '');
    const name = `${e.sight.endsWith(SNOW) ? 'snowy ' : ''}${names.get(id) ?? id}`;
    scenes[name] = (scenes[name] ?? 0) + e.paid / (paid || 1);
  }
  const nightly = late.reduce((sum, e) => sum + e.paid, 0);
  const nightScenes: Record<string, number> = {};
  for (const e of late) {
    const id = e.sight.replace(SNOW, '');
    const name = `${e.sight.endsWith(SNOW) ? 'snowy ' : ''}${names.get(id) ?? id}`;
    nightScenes[name] = (nightScenes[name] ?? 0) + e.paid / (nightly || 1);
  }
  const perSection = (cells: number) => cells / CELLS_PER_SECTION / (seen.length || 1);
  return {
    night: nightly / (paid + nightly || 1),
    nightScenes,
    fares: ((paid + nightly) / PASSENGERS / (seen.length || 1)) * layout.speed,
    scenes,
    worth: 0,
    variety: 0,
    novelty: seen.reduce((sum, e) => sum + e.share, 0) / (seen.length || 1),
    backdrop: 0,
    fell: perSection(fell),
    shaken: perSection(shaken),
    landed: perSection(landed),
  };
}

/** Small changes on the real rules, keeping whatever is better. The layout may turn into another kind. */
function improve(s: Situation, start: Layout, tries: number, seed: number): Found {
  const rnd = random(seed);
  const { vary } = variations(s, rnd, []);
  const found = (layout: Layout): Found => {
    const outcome = evaluateReal(s, layout);
    return { layout, outcome, niche: nicheOf(s, layout, outcome) };
  };
  let best = found(start);
  let current = best;
  for (let i = 0; i < tries; i++) {
    const layout = vary(current.layout);
    if (!fits(RULES, s, layout)) continue;
    const next = found(layout);
    if (next.outcome.fares < current.outcome.fares * (1 - 0.04 * (1 - i / tries) * rnd())) continue;
    current = next;
    if (next.outcome.fares > best.outcome.fares) best = next;
  }
  return best;
}

interface Reference {
  situation: string;
  layouts: {
    faresPerMinutePerPassenger: number;
    sectionsPerMinute: number;
    fast: string[]; night?: number;
    machines: ReferenceMachine[];
    mountains: ReferenceMachine[];
  }[];
}
interface ReferenceMachine { kind: Machine['kind']; run: string; bay: number; pegs: string; fitting?: Fitting }

/** The reference layouts of a point, in the terms of the model. */
function references(s: Situation): { layout: Layout; expected: number }[] {
  const file = readFileSync(new URL('reference-layouts.json', import.meta.url), 'utf8');
  const all = JSON.parse(file) as Reference[];
  const back = (machines: ReferenceMachine[], path: Path): Machine[] => machines.map(({ kind, run, bay, pegs, fitting }) => ({
    kind,
    at: path.places.findIndex((p) => RUNS[p.run] === run && p.column === bay - 1),
    pegs: [...pegs].reduce((sum, peg, i) => sum + (Number(peg) << i), 0),
    ...(fitting && { fit: fitting }),
  }));
  return (all.find((r) => r.situation === s.name)?.layouts ?? []).map((l) => ({
    layout: {
      machines: back(l.machines, pathOf(s.phase)),
      far: back(l.mountains, FAR),
      speed: l.sectionsPerMinute,
      fast: l.fast.reduce((sum, run) => sum | (1 << RUNS.findIndex((r) => r === run)), 0),
      ...(l.night !== undefined && { night: l.night - 1 }),
    },
    expected: l.faresPerMinutePerPassenger,
  }));
}

interface Job { point: string; layout: Layout; tries: number; seed: number }
const percent = (share: number) => `${Math.round(share * 100)}%`;

if (!isMainThread) {
  const { point, layout, tries, seed } = workerData as Job;
  const s = situations('plain').find(({ name }) => name === point)!;
  parentPort!.postMessage(improve(s, layout, tries, seed));
} else if (process.argv[1]?.endsWith('real.ts')) {
  const [points = 'ABCDE', tries = '0', seed = '1'] = process.argv.slice(2);
  for (const s of situations('plain')) {
    if (!points.includes(s.name[0]!)) continue;
    let starts = references(s);
    if (Number(tries) > 0) {
      const found = await explore(RULES, s, 150_000, { starts: starts.map((r) => r.layout), seed: Number(seed) });
      starts = distinct(s, found, found[0]!.outcome.fares * 0.7).slice(0, 16)
        .map(({ layout, outcome }) => ({ layout, expected: Math.round(outcome.fares) }));
    }
    const results: Found[] = [];
    let next = 0;
    const work = async () => {
      while (next < starts.length) {
        const i = next++;
        const job: Job = { point: s.name, layout: starts[i]!.layout, tries: Number(tries), seed: Number(seed) * 100 + i };
        results[i] = await new Promise<Found>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: job });
          worker.once('message', resolve);
          worker.once('error', reject);
        });
      }
    };
    await Promise.all(Array.from({ length: availableParallelism() }, work));
    const best = Math.max(...results.map((r) => r.outcome.fares));
    const order = [...results.keys()].sort((a, b) => results[b]!.outcome.fares - results[a]!.outcome.fares);
    const kept = distinct(s, order.map((i) => results[i]!), best * 0.85);
    console.log(`\n## ${s.name}: best ${best.toFixed(0)}, ${kept.length} clearly different layouts within 15%`);
    for (const i of order) {
      const { layout, outcome, niche } = results[i]!;
      const scenes = Object.entries(outcome.scenes).sort((a, b) => b[1] - a[1]).slice(0, 4);
      console.log(`${percent(outcome.fares / best)} ${niche}; ${outcome.fares.toFixed(0)}, the model expected ${starts[i]!.expected} before; shows ${scenes.map(([n, v]) => `${n} ${percent(v)}`).join(', ')}`);
      if (kept.includes(results[i]!)) console.log(`     ${describe(s.phase, layout)}`);
    }
  }
}
