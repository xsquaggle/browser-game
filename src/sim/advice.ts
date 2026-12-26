/** Tells a good bay from a poor one, for whoever is choosing. Nothing here decides what is allowed. */
import { STANDS } from './land.ts';
import { FITTINGS, MOUNTAIN_SPEED_SHARE, SET_TICKS } from './numbers.ts';
import { bayPlace } from './path.ts';
import { MAIN, MOUNTAINS, shedOf } from './shed.ts';
import { cellCount } from './strip.ts';
import { CELLS_PER_SECTION, TICKS_PER_SECOND } from './types.ts';
import type { DeepReadonly, Machine, ReadonlyState, Spot, Strip } from './types.ts';
import { machinePace } from './works.ts';

/** Machines after which there is something for a Shaker to take off. */
const ADDS: ReadonlySet<string> = new Set(['crimper', 'flocker', ...Object.keys(STANDS)]);

/** Whether a machine leaves no grass anywhere. A Shaker with a peg out does. */
function clears({ kind, pegs }: DeepReadonly<Machine>): boolean {
  return kind === 'crimper' || (kind === 'shaker' && pegs.every(Boolean));
}

/** Cells that the land has to travel from one place to the other. On an open strip it never comes back. */
function distance(strip: DeepReadonly<Strip>, from: number, to: number): number {
  const cells = cellCount(strip);
  return strip.joined ? (to - from + cells) % cells : to - from;
}

/**
 * Whether what a kind of machine stands on the land from a bay has set in time, at the speed that the regulator
 * is set to. `falls`: it still sways where the land turns over. `sways`: it still sways when passengers judge it,
 * by day or by night. If both would happen, the first one counts. Null if the machine stands nothing there.
 */
export function holdsInTime(state: ReadonlyState, kind: string, spot: Spot, fitting: string | null = null): 'holds' | 'falls' | 'sways' | null {
  const thing = STANDS[kind];
  const strip = state.strips.find(({ id }) => id === spot.strip);
  const place = strip ? bayPlace(strip.path, spot.run, spot.bay) : null;
  if (!thing || !strip || place === null) return null;

  const { window, turns } = shedOf(strip);
  const judged = [window];
  if (strip.id === MAIN && state.night !== null) judged.push(bayPlace(strip.path, 'return', state.night)!);
  const [next] = [
    ...turns.map((turn) => ({ away: distance(strip, place, turn.place), then: 'falls' as const })),
    ...judged.map((at) => ({ away: distance(strip, place, at), then: 'sways' as const })),
  ].filter(({ away }) => away > 0).sort((a, b) => a.away - b.away);
  const cellsPerTick = (state.regulator * (strip.id === MOUNTAINS ? MOUNTAIN_SPEED_SHARE : 1) * CELLS_PER_SECTION) / 60 / TICKS_PER_SECOND;
  const setTicks = SET_TICKS[thing] * (fitting === null ? 1 : FITTINGS.get(fitting)!.setSecondsMultiplier);
  return next && next.away < setTicks * cellsPerTick ? next.then : 'holds';
}

/**
 * Whether a kind of machine would achieve nothing in a bay, going by the machines that the land
 * meets before and after it, and by what comes round again on a loop. Name a machine to `leaveOut`
 * while it is being moved. Pegs are not compared, because they are quickly changed.
 */
export function isIdleSpot(state: ReadonlyState, kind: string, spot: Spot, leaveOut?: number): boolean {
  const strip = state.strips.find(({ id }) => id === spot.strip);
  const place = strip ? bayPlace(strip.path, spot.run, spot.bay) : null;
  if (!strip || place === null) return true;

  const others = state.machines
    .filter((machine) => machine.strip === strip.id && machine.id !== leaveOut)
    .map((machine) => ({ machine, at: bayPlace(strip.path, machine.run, machine.bay)! }));
  /** The nearest first. */
  const before = others
    .map(({ machine, at }) => ({ machine, away: distance(strip, at, place) }))
    .filter(({ away }) => away > 0)
    .sort((a, b) => a.away - b.away);
  const beforeWindow = others
    .map(({ machine, at }) => ({ machine, away: distance(strip, place, at) }))
    .filter(({ away }) => away > 0 && away < distance(strip, place, shedOf(strip).window))
    .sort((a, b) => a.away - b.away);

  const comesRound = (field: 'ground' | 'grass' | 'tree' | 'house' | 'sheep') => strip.joined && strip.land[field].some((it) => it !== 0);
  // Whichever of these has worked on the land last decides whether there is grass.
  const last = before.find(({ machine }) => machine.kind === 'flocker' || clears(machine))?.machine;
  const grass = last ? last.kind === 'flocker' : comesRound('grass');

  switch (kind) {
    case 'crimper':
      return false;
    case 'flocker': {
      if (last?.kind === 'flocker' && last.pegs.every(Boolean) && machinePace(state, kind, last) >= state.regulator) return true;
      // Before a machine that takes it off again, grass is only good for what is planted on it in between.
      const next = beforeWindow.find(({ machine }) => clears(machine) || STANDS[machine.kind])?.machine;
      return next !== undefined && clears(next);
    }
    case 'shaker':
      return !before.some(({ machine }) => ADDS.has(machine.kind)) && !(['ground', 'grass', 'tree', 'house', 'sheep'] as const).some(comesRound);
    case 'weather-loft':
      // From anywhere else, the snow slides off on the way to the window.
      return !grass || spot.run !== 'stage';
    default:
      return !grass;
  }
}
