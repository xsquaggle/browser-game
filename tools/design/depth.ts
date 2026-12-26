/**
 * Tests whether the belt has one obvious best layout.
 * Run: node tools/design/depth.ts [thousands of tries] [plain|any] [only these situations, e.g. DE] [seed] [viable share]
 * All five take about five minutes at 100 thousand tries. Every full run rewrites
 * reference-layouts.json, which the game's own simulation is checked against.
 *
 * For each point in the game it prints:
 * - the strongest layouts that are clearly unlike each other,
 * - what is left when one kind of machine is taken away (only grass should be essential),
 * - how well the best layouts of the point before still do (they should fall behind).
 */
import { writeFileSync } from 'node:fs';
import { number, type Kind } from './content.ts';
import { buildPath, RULES, RUNS, type Layout, type Machine, type Path } from './rules.ts';
import { distinct, explore } from './explore.ts';
import { describe, evaluate, fits, pathOf, type Found, type Situation } from './search.ts';
import { situations } from './situations.ts';

/** A layout counts as viable within this share of the best one found. */
const VIABLE = Number(process.argv[6] ?? 0.85);

const tries = Number(process.argv[2] ?? 80) * 1000;
const wanted = process.argv[4] ?? 'ABCDE';
const seed = Number(process.argv[5] ?? 1);
const percent = (share: number) => `${Math.round(share * 100)}%`;

const references: object[] = [];
let before: { situation: Situation; found: Found[] } | null = null;
for (const s of situations(process.argv[3] === 'any' ? 'any' : 'plain')) {
  if (!wanted.includes(s.name[0]!)) continue;
  const starts = before ? before.found.slice(0, 60).map((f) => moved(before!.situation, s, f.layout)) : [];
  const found = await explore(RULES, s, tries, { starts, seed });
  const best = found[0]!.outcome.fares;
  const viable = distinct(s, found, best * VIABLE);
  console.log(`\n## ${s.name}: best ${best.toFixed(0)}, ${viable.length} clearly different layouts within ${percent(1 - VIABLE)}`);
  for (const f of viable.slice(0, 8)) {
    const scenes = Object.entries(f.outcome.scenes).sort((a, b) => b[1] - a[1]).slice(0, 4);
    console.log(`${percent(f.outcome.fares / best)} ${f.niche}; shows ${scenes.map(([n, v]) => `${n} ${percent(v)}`).join(', ')}`);
    console.log(`     ${describe(s.phase, f.layout)}`);
  }
  references.push({
    situation: s.name,
    phase: s.phase,
    layouts: viable.map((f) => ({ faresPerMinutePerPassenger: Math.round(f.outcome.fares * 10) / 10, ...plain(s, f.layout) })),
  });
  const left = await Promise.all(s.kinds.map(async (kind) => {
    const rest = { ...s, kinds: s.kinds.filter((k) => k !== kind) };
    const f = await explore(RULES, rest, tries / 4, { starts: found.map((x) => without(x.layout, kind)), seed, workers: 1 });
    return `${kind} ${percent(f[0]!.outcome.fares / best)}`;
  }));
  console.log(`Best without one kind: ${left.join(', ')}`);
  if (before) {
    const kept = before.found.slice(0, 40).map((f) => carriedOver(s, moved(before!.situation, s, f.layout)));
    console.log(`The old best, unchanged but for speed: ${percent(kept[0]! / best)} of the new best. Best of the old top 40: ${percent(Math.max(...kept) / best)}`);
  }
  before = { situation: s, found };
}

if (wanted === 'ABCDE')
  writeFileSync(new URL('reference-layouts.json', import.meta.url), `${JSON.stringify(references, null, 1)}\n`);

/** A layout in the terms of the bible: runs, bays counted from 1, and pegs in order. */
function plain(s: Situation, layout: Layout) {
  const list = (machines: Machine[], places: Path['places']) =>
    machines.map(({ kind, at, pegs, fit }) => ({
      kind,
      run: RUNS[places[at]!.run],
      bay: places[at]!.column + 1,
      pegs: Array.from({ length: 8 }, (_, i) => (pegs >> i) & 1).join(''),
      ...(fit && { fitting: fit }),
    }));
  return {
    sectionsPerMinute: layout.speed,
    fast: RUNS.filter((_, run) => ((layout.fast ?? 0) >> run) & 1),
    ...(layout.night !== undefined && { night: layout.night + 1 }),
    machines: list(layout.machines, pathOf(s.phase).places),
    mountains: list(layout.far, buildPath('far').places),
  };
}

function without(layout: Layout, kind: Kind): Layout {
  const keep = (m: { kind: Kind }) => m.kind !== kind;
  return { ...layout, machines: layout.machines.filter(keep), far: layout.far.filter(keep) };
}

/**
 * The best that one layout can do in a new situation when only its speed may change. The night carriage hangs
 * itself with its middle in the eighth bay, or as near to it as it can.
 */
function carriedOver(to: Situation, layout: Layout): number {
  const places = to.night && layout.night === undefined ? [7, 8, 6, 5, 4, 3, 2, 1] : [];
  const night = places.find((bay) => fits(RULES, to, { ...layout, night: bay }));
  let best = 0;
  for (let speed = number('regulator', 'slowestSectionsPerMinute'); speed <= to.maxSpeed; speed += 2) {
    const l = { ...layout, speed, ...(night !== undefined && { night }) };
    if (fits(RULES, to, l)) best = Math.max(best, evaluate(RULES, to.phase, l).fares);
  }
  return best;
}

/** The same machines in the same bays, after the path itself has changed. */
function moved(from: Situation, to: Situation, layout: Layout): Layout {
  if (from.phase === to.phase) return layout;
  const old = pathOf(from.phase);
  const next = pathOf(to.phase);
  const machines = layout.machines.map((m) => {
    const p = old.places[m.at]!;
    return { ...m, at: next.places.findIndex((q) => q.run === p.run && q.column === p.column) };
  });
  return { ...layout, machines };
}
