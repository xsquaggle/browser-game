/** Runs searches on all processor cores and combines what they find. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { RUNS, type Layout, type Rules } from './rules.ts';
import { pathOf, polish, search, type Found, type Situation } from './search.ts';

/** Two layouts are clearly different when they share less than half of what defines them. */
const DIFFERENT = 0.5;
/** How many of the strongest kinds are improved further, so that they compare fairly. */
const POLISHED = 24;
/** The searchers stop this often to share what they have found, or each gets stuck on its own. */
const ROUNDS = 4;

interface Job {
  rules: Rules;
  situation: Situation;
  tries: number;
  seed: number;
  starts: Layout[];
  polish: Found[];
}

function runJob(job: Job): Promise<Found[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job });
    worker.once('message', resolve);
    worker.once('error', reject);
  });
}

const strongest = (found: Iterable<Found>) => [...found].sort((a, b) => b.outcome.fares - a.outcome.fares);

/** The best layout of every kind, strongest first. */
export async function explore(
  rules: Rules, situation: Situation, tries: number, options: { starts?: Layout[]; seed?: number; workers?: number } = {},
): Promise<Found[]> {
  const workers = options.workers ?? availableParallelism();
  const seed = (options.seed ?? 1) * 1000;
  const best = new Map<string, Found>();
  const keep = (list: Found[]) => {
    for (const f of list) {
      const old = best.get(f.niche);
      if (!old || f.outcome.fares > old.outcome.fares) best.set(f.niche, f);
    }
  };
  const share = Math.ceil(tries / 2 / workers);
  const each = (make: (i: number) => Partial<Job>) =>
    Promise.all(Array.from({ length: workers }, (_, i) =>
      runJob({ rules, situation, tries: share, seed: seed + i, starts: [], polish: [], ...make(i) })));
  let starts = options.starts ?? [];
  for (let round = 0; round < ROUNDS; round++) {
    keep((await each((i) => ({ starts, tries: Math.ceil(share / ROUNDS), seed: seed + round * 100 + i }))).flat());
    starts = strongest(best.values()).slice(0, 80).map((f) => f.layout);
  }
  const top = distinct(situation, strongest(best.values()), 0).slice(0, POLISHED);
  keep((await each((i) => ({ seed: seed + 500 + i, polish: top.filter((_, k) => k % workers === i) }))).flat());
  return strongest(best.values());
}

/** 0 for the same layout, 1 for nothing in common: machines, where they stand, and the scenes. */
export function distance(s: Situation, a: Found, b: Found): number {
  const [x, y] = [traits(s, a), traits(s, b)];
  let shared = 0;
  let all = 0;
  for (const key of new Set([...x.keys(), ...y.keys()])) {
    shared += Math.min(x.get(key) ?? 0, y.get(key) ?? 0);
    all += Math.max(x.get(key) ?? 0, y.get(key) ?? 0);
  }
  return 1 - shared / all;
}

function traits(s: Situation, { layout, outcome }: Found): Map<string, number> {
  const counts = new Map<string, number>();
  const put = (key: string, by: number) => counts.set(key, (counts.get(key) ?? 0) + by);
  const { places } = pathOf(s.phase);
  for (const m of layout.machines) put(`${m.kind}@${RUNS[places[m.at]!.run]}`, 1);
  for (const m of layout.far) put(`${m.kind}@mountains`, 1);
  const machines = layout.machines.length + layout.far.length;
  const day = machines * (1 - outcome.night);
  for (const [name, share] of Object.entries(outcome.scenes)) put(`shows ${name}`, share * day);
  for (const [name, share] of Object.entries(outcome.nightScenes)) put(`shows ${name} at night`, share * machines * outcome.night);
  return counts;
}

/** Strongest first, keeping only layouts clearly different from every one already kept. */
export function distinct(s: Situation, found: Found[], floor: number): Found[] {
  const kept: Found[] = [];
  for (const f of found)
    if (f.outcome.fares >= floor && kept.every((k) => distance(s, k, f) >= DIFFERENT)) kept.push(f);
  return kept;
}

if (!isMainThread) {
  // Other tools import this file into workers of their own, which carry other jobs.
  const job = workerData && 'polish' in workerData ? (workerData as Job) : undefined;
  if (job?.polish.length) {
    const tries = Math.ceil(job.tries / job.polish.length);
    parentPort!.postMessage(job.polish.map((f, i) => polish(job.rules, job.situation, f, tries, job.seed + i * 10)));
  } else if (job) {
    parentPort!.postMessage(search(job.rules, job.situation, job.tries, job.seed, job.starts));
  }
}
