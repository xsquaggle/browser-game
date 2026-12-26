/**
 * Looks for the best layout of every clearly different kind, not just the best overall.
 * Each kind is a niche: how fast the belt runs, plus what passengers mostly see (open line)
 * or how the land is made new again (loop). Good layouts of one niche seed the others.
 */
import { number, type Kind } from './content.ts';
import {
  buildPath, canStand, COLUMNS, nightTakes, FEELERS, isFeeler, run, runFar, RUNS, steamUsed, takes,
  type Fitting, type Layout, type Machine, type Outcome, type Path, type Phase, type Rules,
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
  /** Fittings on offer, how many machines may carry one, and how many runs may go fast. */
  parts: readonly Fitting[];
  fittings: number;
  fastRuns: number;
  /** Whether a night carriage hangs on the return run. */
  night: boolean;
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
const PATHS = { stage: buildPath('stage'), undercroft: buildPath('undercroft'), loop: buildPath('loop') };
export const pathOf = (phase: Situation['phase']): Path => PATHS[phase];

export function evaluate(rules: Rules, phase: Situation['phase'], layout: Layout): Outcome {
  const path = pathOf(phase);
  const n = path.places.length;
  return path.loop ? run(rules, layout, path, n * 3, n * 4) : run(rules, layout, path, n + 16, 32);
}

/** The scenes that bring in most of the money. */
export function look(outcome: Outcome): string {
  const main = Object.entries(outcome.scenes).filter(([, share]) => share >= 0.2);
  return main.map(([name]) => name).sort().join(', ') || 'a bit of everything';
}

/** How a place is made to look different from when it was last seen. */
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

const bits = (mask: number) => mask.toString(2).replaceAll('0', '').length;

export function fits(rules: Rules, s: Situation, l: Layout): boolean {
  if (l.speed < SLOWEST || l.speed > s.maxSpeed || steamUsed(rules, l) > s.steam) return false;
  if (l.far.length && !s.far) return false;
  if (bits(l.fast ?? 0) > s.fastRuns) return false;
  if ((l.night !== undefined) !== s.night) return false;
  if (l.night !== undefined && (l.night < 1 || l.night > COLUMNS - 2)) return false;
  if (l.night !== undefined) for (const m of l.machines) {
    const p = pathOf(s.phase).places[m.at];
    if (p?.run === 3 && nightTakes(rules, l.night, p.column)) return false;
  }
  let fitted = 0;
  for (const m of l.machines) if (m.fit) {
    if (!takes(m.kind, m.fit)) return false;
    fitted++;
  }
  if (fitted > s.fittings) return false;
  for (const [machines, path] of [[l.machines, pathOf(s.phase)], [l.far, FAR_PATH]] as const) {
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
  const path = pathOf(s.phase);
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
    let layout: Layout = { machines: [], far: [], speed };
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
    const m: Machine = { kind: pick(s.kinds), at: pick(path.bays), pegs: pick(s.pegs) };
    if (canStand(m.kind, path.places[m.at]!)) machines.push(m);
  };
  /** Fits a part, takes one off, or hands it to another machine. */
  const refit = (machines: Machine[]) => {
    const m = pick(machines);
    const r = rnd();
    if (m.fit && r < 0.35) delete m.fit;
    else if (m.fit && r < 0.55) {
      const to = pick(machines);
      if (!takes(to.kind, m.fit)) return;
      const { fit } = m;
      if (to.fit && takes(m.kind, to.fit)) m.fit = to.fit; else delete m.fit;
      to.fit = fit;
    } else {
      const fit = pick(s.parts);
      if (takes(m.kind, fit)) m.fit = fit;
    }
  };
  /** What costs nothing with fittings: handing one to another machine, or setting a feeler. */
  const rehang = (machines: Machine[]) => {
    const m = pick(machines.filter((x) => x.fit));
    if (isFeeler(m.fit!) && rnd() < 0.5) m.fit = pick(FEELERS);
    else {
      const to = pick(machines);
      const { fit } = m as { fit: Fitting };
      if (to === m || !takes(to.kind, fit) || (to.fit && !takes(m.kind, to.fit))) return;
      if (to.fit) m.fit = to.fit; else delete m.fit;
      to.fit = fit;
    }
  };
  const shift = (l: Layout) => {
    const run = 1 << Math.floor(rnd() * RUNS.length);
    l.fast = (l.fast ?? 0) ^ run;
    if (bits(l.fast) > s.fastRuns) l.fast = run;
  };
  const usePegs = (m: Machine, pegs: number) => {
    if (s.pegs.includes(pegs)) m.pegs = pegs;
  };
  const fresh = (): Layout => {
    const l: Layout = {
      machines: [], far: [], speed: SLOWEST + Math.floor(rnd() * (s.maxSpeed - SLOWEST + 1)),
    };
    if (s.night) l.night = 1 + Math.floor(rnd() * (COLUMNS - 2));
    for (let k = 0; k < 8; k++) add(l.machines, pathOf(s.phase));
    return l;
  };
  const vary = (from: Layout, onlyFar = false): Layout => {
    const l: Layout = {
      ...from, machines: from.machines.map((m) => ({ ...m })), far: from.far.map((m) => ({ ...m })),
    };
    if (plans.length && rnd() < 0.06) l.far = pick(plans).map((m) => ({ ...m }));
    for (let i = 1 + Math.floor(rnd() * 3); i > 0; i--) {
      if (!onlyFar && s.fittings && l.machines.length && rnd() < 0.2) {
        refit(l.machines);
        continue;
      }
      if (!onlyFar && s.night && rnd() < 0.06) {
        l.night = rnd() < 0.5 ? Math.max(1, Math.min(COLUMNS - 2, l.night! + (rnd() < 0.5 ? 1 : -1))) : 1 + Math.floor(rnd() * (COLUMNS - 2));
        continue;
      }
      if (!onlyFar && s.fastRuns && rnd() < 0.05) {
        shift(l);
        continue;
      }
      const far = onlyFar || (s.far && rnd() < 0.06);
      const machines = far ? l.far : l.machines;
      const path = far ? FAR_PATH : pathOf(s.phase);
      const r = rnd();
      if (r < 0.17 || machines.length === 0) add(machines, path);
      else if (r < 0.28) machines.splice(Math.floor(rnd() * machines.length), 1);
      else if (r < 0.4) pick(machines).at = pick(path.bays);
      else if (r < 0.46) {
        const [a, b] = [pick(machines), pick(machines)];
        [a.at, b.at] = [b.at, a.at];
      } else if (r < 0.52) {
        const m = pick(machines);
        m.kind = pick(s.kinds);
        if (m.fit && !takes(m.kind, m.fit)) delete m.fit;
      }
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
      } else l.speed = Math.round(l.speed + (rnd() - 0.5) * 14);
    }
    return l;
  };
  /** One change that needs no purchase: where a machine stands, its pegs, or the speed. */
  const move = (from: Layout): Layout => {
    const l: Layout = {
      ...from, machines: from.machines.map((m) => ({ ...m })), far: from.far.map((m) => ({ ...m })),
    };
    for (let i = 1 + Math.floor(rnd() * 2); i > 0; i--) {
      if (s.night && rnd() < 0.06) {
        l.night = 1 + Math.floor(rnd() * (COLUMNS - 2));
        continue;
      }
      if (s.fastRuns && rnd() < 0.05) {
        shift(l);
        continue;
      }
      if (rnd() < 0.15 && l.machines.some((m) => m.fit)) {
        rehang(l.machines);
        continue;
      }
      const far = l.far.length > 0 && rnd() < 0.15;
      const machines = far ? l.far : l.machines;
      const r = rnd();
      if (machines.length === 0 || r < 0.25) l.speed = Math.round(l.speed + (rnd() - 0.4) * 12);
      else if (r < 0.5) pick(machines).at = pick(far ? FAR_PATH.bays : pathOf(s.phase).bays);
      else if (r < 0.6) {
        const [a, b] = [pick(machines), pick(machines)];
        [a.at, b.at] = [b.at, a.at];
      } else pick(machines).pegs = pick(s.pegs);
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
  const planned = starts.filter((l) => l.far.length > 0).map((l) => l.far);
  const { fresh, vary, pick } = variations(s, rnd, planned.length ? planned : mountainPlans(rules, s, rnd));
  const found = new Map<string, Found>();
  const offer = (layout: Layout) => {
    if (!fits(rules, s, layout)) return;
    const outcome = evaluate(rules, s.phase, layout);
    const niche = nicheOf(s, layout, outcome);
    const old = found.get(niche);
    if (!old || outcome.fares > old.outcome.fares) found.set(niche, { layout, outcome, niche });
  };
  offer({ machines: [], far: [], speed: SLOWEST, ...(s.night && { night: 8 }) });
  for (const l of starts) {
    offer(l);
    if (s.night && l.night === undefined) for (let c = 1; c < COLUMNS - 1; c++) offer({ ...l, night: c, machines: l.machines.filter((m) => {
      const p = pathOf(s.phase).places[m.at]!;
      return !(p.run === 3 && nightTakes(rules, c, p.column));
    }) });
  }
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
      return `${m.kind}@${RUNS[p.run]}${p.column + 1}${pegText(m.pegs)}${m.fit ? `+${m.fit}` : ''}`;
    }).join(' ');
  const path = pathOf(phase);
  const far = layout.far.length ? ` || mountains: ${list(layout.far, FAR_PATH)}` : '';
  const fast = RUNS.filter((_, run) => ((layout.fast ?? 0) >> run) & 1);
  return `${layout.night === undefined ? '' : `night at ${layout.night + 1}, `}speed ${layout.speed}${fast.length ? `, fast ${fast.join(' and ')}` : ''}: ${list(layout.machines, path)}${far}`;
}
