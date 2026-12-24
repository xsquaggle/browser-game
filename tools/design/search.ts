/**
 * Looks for the best layout of every clearly different kind, not just the best overall.
 * Each kind is a niche: how fast the belt runs, plus what passengers mostly see (open line)
 * or how the land is made new again (loop). Good layouts of one niche seed the others.
 */
import { number, type Kind } from './content.ts';
import {
  buildPath, canStand, COLUMNS, MAX_SLACK, run, runFar, RUNS, steamUsed,
  type Layout, type Machine, type Outcome, type Path, type Phase, type Rules,
} from './rules.ts';

export interface Situation {
  name: string;
  phase: Exclude<Phase, 'far'>;
  steam: number;
  maxSpeed: number;
  kinds: readonly Kind[];
  /** Peg patterns on offer. Before pegs are unlocked every section is treated alike. */
  pegs: readonly number[];
  /** Whether the mountain strip has been unlocked. */
  far: boolean;
}

export interface Found {
  layout: Layout;
  outcome: Outcome;
  niche: string;
}

/** Repeatable random numbers, so that a run can be reproduced. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const turned = (patterns: number[]) => {
  const all = new Set<number>();
  for (const b of patterns)
    for (let r = 0; r < 8; r++) all.add(((b << r) | (b >> (8 - r))) & 255);
  return [...all];
};
export const NO_PEGS = [0b11111111];
/** Patterns a person would try: all, every other, pairs, halves, one in four, and their opposites. */
export const PLAIN_PEGS = turned([0b11111111, 0b01010101, 0b00110011, 0b00001111, 0b00010001, 0b01110111]);
export const ANY_PEGS = Array.from({ length: 255 }, (_, i) => i + 1);

const FAR_PATH = buildPath('far');
const SLOWEST = number('regulator', 'slowestSectionsPerMinute');
const PATHS = {
  stage: [buildPath('stage')],
  undercroft: [buildPath('undercroft')],
  loop: Array.from({ length: MAX_SLACK + 1 }, (_, slack) => buildPath('loop', slack)),
};
export const pathOf = (phase: Situation['phase'], layout: Layout): Path =>
  PATHS[phase][phase === 'loop' ? layout.slack : 0]!;

export function evaluate(rules: Rules, phase: Situation['phase'], layout: Layout): Outcome {
  const path = pathOf(phase, layout);
  const n = path.places.length;
  return path.loop ? run(rules, layout, path, n * 3, n * 4) : run(rules, layout, path, n + 16, 32);
}

/** The scenes that bring in most of the money. */
export function look(outcome: Outcome): string {
  const main = Object.entries(outcome.scenes).filter(([, share]) => share >= 0.2);
  return main.map(([name]) => name).sort().join(', ') || 'a bit of everything';
}

/** How the land is made different from the last lap. */
export function refresh(layout: Layout, path: Path, outcome: Outcome): string {
  const uses = new Set<string>();
  for (const m of layout.machines) {
    if (m.kind === 'crimper') uses.add('press again');
    if (m.kind === 'shaker') uses.add(path.places[m.at]!.run === 1 ? 'shake onto floor' : 'shake into net');
    if (m.kind === 'weather-loft') uses.add('weather-loft');
  }
  if (outcome.fell > 0.15) uses.add('let fall');
  return [...uses].sort().join(' + ') || 'nothing';
}

const speedName = (speed: number, max: number) =>
  speed < max * 0.45 ? 'slow' : speed < max * 0.75 ? 'medium' : 'fast';

export function fits(rules: Rules, s: Situation, l: Layout): boolean {
  if (l.speed < SLOWEST || l.speed > s.maxSpeed || steamUsed(rules, l) > s.steam) return false;
  if (l.far.length && !s.far) return false;
  for (const [machines, path] of [[l.machines, pathOf(s.phase, l)], [l.far, FAR_PATH]] as const) {
    const taken = new Set<number>();
    for (const m of machines) {
      const place = path.places[m.at];
      if (!place || !path.bays.includes(m.at) || taken.has(m.at)) return false;
      if (!canStand(m.kind, place) || !s.kinds.includes(m.kind)) return false;
      taken.add(m.at);
    }
  }
  return true;
}

export function nicheOf(s: Situation, layout: Layout, outcome: Outcome): string {
  const path = pathOf(s.phase, layout);
  return `${speedName(layout.speed, s.maxSpeed)} | ${path.loop ? refresh(layout, path, outcome) : look(outcome)}`;
}

/**
 * Good mountain layouts for each amount of steam. The mountains only multiply what is in
 * front of them, so they can be worked out first and then offered to the main search whole.
 */
function mountainPlans(rules: Rules, s: Situation, rnd: () => number): Machine[][] {
  if (!s.far) return [];
  const { vary } = variations({ ...s, phase: 'stage', far: true }, rnd, []);
  const cost = (far: Machine[]) => far.reduce((sum, m) => sum + rules.steam[m.kind], 0);
  const plans: Machine[][] = [];
  for (const speed of [30, 50]) for (const steam of [1, 2, 3, 4.5, 6]) {
    let best: Machine[] = [];
    let score = 0;
    let layout: Layout = { machines: [], far: [], speed, slack: 0 };
    for (let i = 0; i < 1200; i++) {
      const next = vary(layout, true);
      const cheap = { ...next, machines: [], speed: SLOWEST };
      if (cost(next.far) > steam || !fits(rules, { ...s, phase: 'stage', steam: 99 }, cheap)) continue;
      const value = runFar(rules, next.far, speed);
      if (value < score * 0.97) continue;
      layout = next;
      if (value > score) [best, score] = [next.far, value];
    }
    plans.push(best);
  }
  return plans;
}

/** Makes small random changes to layouts, some of them several matching changes at once. */
export function variations(s: Situation, rnd: () => number, plans: Machine[][]) {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const add = (machines: Machine[], path: Path) => {
    const m = { kind: pick(s.kinds), at: pick(path.bays), pegs: pick(s.pegs) };
    if (canStand(m.kind, path.places[m.at]!)) machines.push(m);
  };
  const usePegs = (m: Machine, pegs: number) => {
    if (s.pegs.includes(pegs)) m.pegs = pegs;
  };
  const fresh = (): Layout => {
    const l: Layout = {
      machines: [], far: [], speed: SLOWEST + Math.floor(rnd() * (s.maxSpeed - SLOWEST + 1)),
      slack: s.phase === 'loop' ? Math.floor(rnd() * (MAX_SLACK + 1)) : 0,
    };
    for (let k = 0; k < 8; k++) add(l.machines, pathOf(s.phase, l));
    return l;
  };
  const vary = (from: Layout, onlyFar = false): Layout => {
    const l: Layout = {
      ...from, machines: from.machines.map((m) => ({ ...m })), far: from.far.map((m) => ({ ...m })),
    };
    if (plans.length && rnd() < 0.06) l.far = pick(plans).map((m) => ({ ...m }));
    for (let i = 1 + Math.floor(rnd() * 3); i > 0; i--) {
      const far = onlyFar || (s.far && rnd() < 0.06);
      const machines = far ? l.far : l.machines;
      const path = far ? FAR_PATH : pathOf(s.phase, l);
      const r = rnd();
      if (r < 0.17 || machines.length === 0) add(machines, path);
      else if (r < 0.28) machines.splice(Math.floor(rnd() * machines.length), 1);
      else if (r < 0.4) pick(machines).at = pick(path.bays);
      else if (r < 0.46) {
        const [a, b] = [pick(machines), pick(machines)];
        [a.at, b.at] = [b.at, a.at];
      } else if (r < 0.52) pick(machines).kind = pick(s.kinds);
      else if (r < 0.62) pick(machines).pegs = pick(s.pegs);
      else if (r < 0.7) {
        const m = pick(machines);
        usePegs(m, m.pegs ^ (1 << Math.floor(rnd() * 8)));
      } else if (r < 0.75) {
        // Two machines share the work of one, each taking the sections the other leaves.
        const [a, b] = [pick(machines), pick(machines)];
        if (a.kind === b.kind) usePegs(b, 255 & ~a.pegs);
      } else if (r < 0.8) {
        const m = pick(machines);
        usePegs(m, ((m.pegs << 1) | (m.pegs >> 7)) & 255);
      } else if (r < 0.94) l.speed = Math.round(l.speed + (rnd() - 0.5) * 14);
      else if (s.phase === 'loop') {
        const slack = Math.floor(rnd() * (MAX_SLACK + 1));
        // Everything after the return run moves along the path when the loop is let out.
        for (const m of l.machines) if (m.at >= COLUMNS) m.at += slack - l.slack;
        l.slack = slack;
      }
    }
    return l;
  };
  /** One change that needs no purchase: where a machine stands, its pegs, or the speed. */
  const move = (from: Layout): Layout => {
    const l: Layout = {
      ...from, machines: from.machines.map((m) => ({ ...m })), far: from.far.map((m) => ({ ...m })),
    };
    for (let i = 1 + Math.floor(rnd() * 2); i > 0; i--) {
      const far = l.far.length > 0 && rnd() < 0.15;
      const machines = far ? l.far : l.machines;
      const r = rnd();
      if (machines.length === 0 || r < 0.25) l.speed = Math.round(l.speed + (rnd() - 0.4) * 12);
      else if (r < 0.5) pick(machines).at = pick(far ? FAR_PATH.bays : pathOf(s.phase, l).bays);
      else if (r < 0.6) {
        const [a, b] = [pick(machines), pick(machines)];
        [a.at, b.at] = [b.at, a.at];
      } else if (r < 0.95) pick(machines).pegs = pick(s.pegs);
      else if (s.phase === 'loop') {
        const slack = Math.floor(rnd() * (MAX_SLACK + 1));
        for (const m of l.machines) if (m.at >= COLUMNS) m.at += slack - l.slack;
        l.slack = slack;
      }
    }
    return l;
  };
  return { fresh, vary, move, pick };
}

/** Keeps the best layout found in every niche. */
export function search(
  rules: Rules, s: Situation, tries: number, seed: number, starts: readonly Layout[] = [],
): Found[] {
  const rnd = random(seed);
  const { fresh, vary, pick } = variations(s, rnd, mountainPlans(rules, s, rnd));
  const found = new Map<string, Found>();
  const offer = (layout: Layout) => {
    if (!fits(rules, s, layout)) return;
    const outcome = evaluate(rules, s.phase, layout);
    const niche = nicheOf(s, layout, outcome);
    const old = found.get(niche);
    if (!old || outcome.fares > old.outcome.fares) found.set(niche, { layout, outcome, niche });
  };
  offer({ machines: [], far: [], speed: SLOWEST, slack: 0 });
  for (const l of starts) offer(l);
  for (let i = 0; i < 300; i++) offer(fresh());
  let all: Found[] = [];
  for (let i = 0; i < tries; i++) {
    if (i % 50 === 0) all = [...found.values()].sort((a, b) => b.outcome.fares - a.outcome.fares);
    // Mostly improve strong niches, but leave weak ones a chance to catch up.
    const from = rnd() < 0.7 ? all[Math.floor(rnd() * Math.min(30, all.length))]! : pick(all);
    offer(vary(from.layout));
  }
  return [...found.values()];
}

/** Improves one layout without letting it turn into another kind, so that kinds compare fairly. */
export function polish(rules: Rules, s: Situation, start: Found, tries: number, seed: number): Found {
  const rnd = random(seed);
  const { vary } = variations(s, rnd, []);
  let best = start;
  let current = start;
  for (let i = 0; i < tries; i++) {
    const layout = vary(current.layout);
    if (!fits(rules, s, layout)) continue;
    const outcome = evaluate(rules, s.phase, layout);
    // Early on, accept slightly worse layouts, to get off local peaks.
    const slip = 0.06 * (1 - i / tries);
    if (outcome.fares < current.outcome.fares * (1 - slip * rnd())) continue;
    if (nicheOf(s, layout, outcome) !== start.niche) continue;
    current = { layout, outcome, niche: start.niche };
    if (outcome.fares > best.outcome.fares) best = current;
  }
  return best;
}

const pegText = (pegs: number) =>
  pegs === 255 ? '' : `[${pegs.toString(2).padStart(8, '0').replaceAll('0', '.').replaceAll('1', 'x')}]`;

export function describe(phase: Situation['phase'], layout: Layout): string {
  const list = (machines: Machine[], path: Path) =>
    [...machines].sort((a, b) => a.at - b.at).map((m) => {
      const p = path.places[m.at]!;
      return `${m.kind}@${RUNS[p.run]}${p.column + 1}${pegText(m.pegs)}`;
    }).join(' ');
  const path = pathOf(phase, layout);
  const far = layout.far.length ? ` || mountains: ${list(layout.far, FAR_PATH)}` : '';
  return `speed ${layout.speed}${path.loop ? `, loop ${path.places.length}` : ''}: ${list(layout.machines, path)}${far}`;
}
