/**
 * Plays a first run with scripted players and prints when everything happens.
 * Run: node tools/design/playthrough.ts                          a table of all players
 *      node tools/design/playthrough.ts planner|casual|hasty [seed]   one run in detail
 *
 * The players buy whatever pays for itself soonest, then rearrange what they own. They
 * differ in how long they take, how well they arrange things and how often they misjudge.
 */
import { MACHINE_PRICE, PRICE_GROWTH, ROLL, rulesFor, STATION_PRICES, UNLOCKS, UPGRADES, type Upgrade } from './economy.ts';
import { tuning } from '../../src/content/tuning.ts';
import { number, type Kind } from './content.ts';
import { buildPath, canStand, type Layout, type Rules } from './rules.ts';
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

export interface Moment { at: number; what: string; income: number }

interface Offer { what: string; price: number; gain: number; apply: () => void }

export function play(player: Player, seed: number): { moments: Moment[]; layouts: string[]; end: number } {
  const rnd = random(seed);
  const levels: Record<Upgrade, number> = { carriage: 0, boiler: 0, gearing: 0, oil: 0, paste: 0 };
  const unlocked = new Set<string>();
  const moments: Moment[] = [];
  const layouts: string[] = [];
  let nextUnlock = 0;
  let station = 0;
  let spliced = false;
  let time = 0;
  let money = 0;
  let roll = ROLL;
  let layout: Layout = { machines: [], far: [], speed: tuning.belt.crankSectionsPerMinute };

  const level = (u: Upgrade, by = 0) => UPGRADES[u].levels[levels[u] + by]!;
  const rules = (extra: Partial<Record<Upgrade, number>> = {}): Rules =>
    rulesFor(levels.oil + (extra.oil ?? 0), levels.paste + (extra.paste ?? 0));
  const situation = (extra: Partial<Record<Upgrade | 'open' | 'pegs' | 'far', number>> = {}): Situation => ({
    name: '',
    phase: spliced ? 'loop' : unlocked.has('undercroft') || extra.open ? 'undercroft' : 'stage',
    steam: level('boiler', extra.boiler ?? 0),
    maxSpeed: level('gearing', extra.gearing ?? 0),
    kinds: [...unlocked].filter((k): k is Kind => k in MACHINE_PRICE),
    pegs: unlocked.has('peg-drums') || extra.pegs ? PLAIN_PEGS : NO_PEGS,
    far: unlocked.has('mountain-strip') || Boolean(extra.far),
    oil: levels.oil,
    paste: levels.paste,
  });
  const income = (l: Layout, s = situation(), r = rules()) =>
    evaluate(r, s.phase, l).fares * level('carriage');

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
  const slowed = (l: Layout, r: Rules, s: Situation): Layout => {
    const result = { ...l };
    while (result.speed > number('regulator', 'slowestSectionsPerMinute') && !fits(r, s, result)) result.speed--;
    return result;
  };
  /** Tries one more machine in several bays and keeps the best. */
  const withMachine = (kind: Kind, s: Situation, r: Rules, tries: number) => {
    let best: { layout: Layout; fares: number } | null = null;
    const path = pathOf(s.phase);
    const spots = path.bays.filter((at) => canStand(kind, path.places[at]!) && layout.machines.every((m) => m.at !== at));
    for (let i = 0; i < Math.min(6, spots.length); i++) {
      const at = spots[Math.floor(rnd() * spots.length)]!;
      const pegs = s.pegs[Math.floor(rnd() * s.pegs.length)]!;
      const l = slowed({ ...layout, machines: [...layout.machines, { kind, at, pegs }] }, r, s);
      if (!fits(r, s, l)) continue;
      const found = arrange(l, s, r, Math.ceil(tries / 6));
      if (!best || found.fares > best.fares) best = found;
    }
    const far = buildPath('far');
    if (s.far) for (let i = 0; i < 4; i++) {
      const at = far.bays[Math.floor(rnd() * far.bays.length)]!;
      const pegs = s.pegs[Math.floor(rnd() * s.pegs.length)]!;
      const l = slowed({ ...layout, far: [...layout.far, { kind, at, pegs }] }, r, s);
      if (!fits(r, s, l)) continue;
      const fares = evaluate(r, s.phase, l).fares;
      if (!best || fares > best.fares) best = { layout: l, fares };
    }
    return best;
  };
  const note = (what: string) => moments.push({ at: time, what, income: income(layout) });
  const pass = (seconds: number) => {
    const s = situation();
    const earned = income(layout, s) / 60;
    for (let i = 0; i < seconds; i++) {
      time++;
      money += earned;
      if (spliced || unlocked.size < 3) continue;
      roll -= layout.speed / 60;
      if (roll <= 0) {
        splice();
        return;
      }
    }
  };
  const splice = () => {
    note('the roll runs out');
    const before = pathOf('undercroft');
    const bays = layout.machines.map((m) => before.places[m.at]!);
    spliced = true;
    unlocked.add('splice').add('shaker');
    const after = pathOf('loop');
    layout = {
      ...layout,
      machines: layout.machines.map((m, i) => ({
        ...m, at: after.places.findIndex((p) => p.run === bays[i]!.run && p.column === bays[i]!.column),
      })),
    };
    note('spliced: same machines, land comes back');
    layouts.push(`before rethinking: ${describe('loop', layout)}`);
    for (let i = 0; i < number('splice', 'freeShakers'); i++)
      layout = withMachine('shaker', situation(), rules(), player.thought)?.layout ?? layout;
    layout = arrange(layout, situation(), rules(), player.thought * 3).layout;
    time += player.puzzled;
    money += (income(layout) * player.puzzled) / 60;
    note('rearranged for the loop');
  };

  // The first minute: a hand crank, a few coins, two machines.
  time = 20;
  unlocked.add('crimper');
  layout.machines.push({ kind: 'crimper', at: 0, pegs: 255 });
  nextUnlock = 1;
  note('crimper');
  time = 45;
  unlocked.add('flocker');
  layout.machines.push({ kind: 'flocker', at: 1, pegs: 255 });
  nextUnlock = 2;
  note('flocker');

  while (time < 5400) {
    const s = situation();
    const r = rules();
    const now = income(layout, s, r);
    const offers: Offer[] = [];
    const consider = (what: string, price: number, then: number, apply: () => void) =>
      offers.push({ what, price, gain: then - now, apply });

    for (const kind of s.kinds) {
      const owned = [...layout.machines, ...layout.far].filter((m) => m.kind === kind).length;
      const found = withMachine(kind, s, r, player.thought / 4);
      if (found) consider(kind, MACHINE_PRICE[kind] * PRICE_GROWTH ** owned, found.fares * level('carriage'), () => {
        layout = found.layout;
      });
    }
    for (const u of Object.keys(UPGRADES) as Upgrade[]) {
      const price = UPGRADES[u].prices[levels[u]];
      if (price === undefined) continue;
      const { needs } = UPGRADES[u];
      const first = needs[levels[u]] ?? needs[0];
      if (first !== undefined && !unlocked.has(first)) continue;
      const next = situation({ [u]: 1 });
      const nr = rules({ [u]: 1 });
      let then: number;
      if (u === 'carriage') then = (now / level('carriage')) * level('carriage', 1);
      else {
        // Steam is worth what the next machine would bring.
        const found = u === 'boiler'
          ? s.kinds.map((k) => withMachine(k, next, nr, player.thought / 8)).reduce((a, b) => ((b?.fares ?? 0) > (a?.fares ?? 0) ? b : a), null)
          : arrange(layout, next, nr, player.thought / 4);
        then = (found?.fares ?? 0) * level('carriage');
        if (u === 'boiler') then = now + (then - now) * 0.7;
      }
      consider(`${u} ${levels[u] + 1}`, price, then, () => { levels[u]++; });
    }
    const sheet = UNLOCKS[nextUnlock];
    const unlock = sheet?.needs.every((need) => unlocked.has(need)) ? sheet : undefined;
    // Whatever is under the next dust sheet is always tempting.
    if (unlock) consider(`UNLOCK ${unlock.id}`, unlock.price, now * 1.35, () => {
      unlocked.add(unlock.id);
      nextUnlock++;
    });
    if (spliced && station < STATION_PRICES.length) consider(`STATION part ${station + 1}`, STATION_PRICES[station]!, now * 1.2, () => { station++; });

    const useful = offers.filter((o) => o.gain > now * 0.005);
    // Time to afford it, plus time to pay it back.
    const cost = (o: Offer) => Math.max(0, o.price - money) / now + o.price / o.gain;
    useful.sort((a, b) => cost(a) - cost(b));
    // A slip is a poor buy within easy reach. Nobody saves up for minutes by mistake.
    const near = useful.filter((o) => (o.price - money) / now < 1);
    if (!useful.length) {
      pass(10);
      continue;
    }
    const slip = near.length > 0 && rnd() < player.slips;
    const choice = slip ? near[Math.floor(rnd() * Math.min(4, near.length))]! : useful[0]!;
    const wasSpliced: boolean = spliced;
    pass(player.seconds);
    while (money < choice.price && spliced === wasSpliced && time < 5400) pass(1);
    if (spliced !== wasSpliced) continue;
    money -= choice.price;
    choice.apply();
    const settled = arrange(layout, situation(), rules(), player.thought);
    if (settled.fares * level('carriage') > income(layout)) layout = settled.layout;
    note(choice.what);
    if (/undercroft|weather-loft|STATION part 1/.test(choice.what)) layouts.push(`${choice.what}: ${describe(situation().phase, layout)}`);
    if (station === STATION_PRICES.length) break;
  }
  note('arrival begins');
  layouts.push(`at the end: ${describe('loop', layout)}`);
  return { moments, layouts, end: time };
}

export const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, ' ')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The moments that matter for pacing. */
export function summary({ moments, end }: ReturnType<typeof play>): string {
  const when = (what: string) => {
    const m = moments.find((x) => x.what.includes(what));
    return m ? clock(m.at) : '  -  ';
  };
  const marks = ['shepherd', 'peg-drums', 'UNLOCK planter', 'UNLOCK undercroft', 'UNLOCK village', 'mountain', 'runs out', 'UNLOCK weather', 'part 1'];
  const shown = moments.filter((m) => m.at > 60);
  const gaps = shown.map((m, i) => m.at - (shown[i - 1]?.at ?? 60));
  const longest = gaps.indexOf(Math.max(...gaps));
  const dip = moments.findIndex((m) => m.what.startsWith('spliced'));
  const fall = dip > 0 ? moments[dip]!.income / moments[dip - 1]!.income : 1;
  const back = dip > 0 ? moments[dip + 1]!.income / moments[dip - 1]!.income : 1;
  return [...marks.map(when), clock(end), `${gaps[longest]} s for ${shown[longest]!.what}`, `${Math.round(fall * 100)}%`, `${Math.round(back * 100)}%`].join(' | ');
}

if (process.argv[1]?.endsWith('playthrough.ts')) {
  const chosen = process.argv[2];
  if (chosen) {
    const { moments, layouts } = play(PLAYERS[chosen]!, Number(process.argv[3] ?? 1));
    for (const m of moments) console.log(`${clock(m.at)}  ${Math.round(m.income).toLocaleString('en').padStart(9)}/min  ${m.what}`);
    for (const l of layouts) console.log(`\n${l}`);
  } else {
    console.log('player | shepherd | pegs | planter | undercroft | press | mountains | roll out | weather | station | arrival | longest wait | after splice | rearranged');
    for (const player of Object.values(PLAYERS))
      for (const seed of [1, 2, 3]) console.log(`${player.name} ${seed} | ${summary(play(player, seed))}`);
  }
}
