/** Tells a good bay from a poor one, for whoever is choosing. Nothing here decides what is allowed. */
import { STANDS } from './land.ts';
import { MACHINES, UPGRADE_NUMBERS } from './numbers.ts';
import { bayPlace } from './path.ts';
import { shedOf } from './shed.ts';
import { cellCount } from './strip.ts';
import type { ReadonlyState, Spot } from './types.ts';

/**
 * Whether a kind of machine would achieve nothing in a bay, going by the machines that the land
 * meets before and after it, and by what comes round again on a loop. Name a machine to `leaveOut`
 * while it is being moved. Pegs are not compared, because they are quickly changed.
 */
export function isIdleSpot(state: ReadonlyState, kind: string, spot: Spot, leaveOut?: number): boolean {
  const strip = state.strips.find(({ id }) => id === spot.strip);
  const place = strip ? bayPlace(strip.path, spot.run, spot.bay) : null;
  if (!strip || place === null) return true;

  const cells = cellCount(strip);
  const distance = (from: number, to: number) => (strip.joined ? (to - from + cells) % cells : to - from);
  const others = state.machines
    .filter((machine) => machine.strip === strip.id && machine.id !== leaveOut)
    .map((machine) => ({ machine, at: bayPlace(strip.path, machine.run, machine.bay)! }));
  /** The nearest first. */
  const before = others
    .map(({ machine, at }) => ({ machine, away: distance(at, place) }))
    .filter(({ away }) => away > 0)
    .sort((a, b) => a.away - b.away);
  const beforeWindow = others
    .map(({ machine, at }) => ({ machine, away: distance(place, at) }))
    .filter(({ away }) => away > 0 && away < distance(place, shedOf(strip).window))
    .sort((a, b) => a.away - b.away);

  const comesRound = (field: 'grass' | 'tree' | 'house' | 'sheep') => strip.joined && strip.land[field].some((it) => it !== 0);
  // Whichever of the two has worked on the land last decides whether there is grass.
  const last = before.find(({ machine }) => machine.kind === 'flocker' || machine.kind === 'crimper')?.machine;
  const grass = last ? last.kind === 'flocker' : comesRound('grass');

  switch (kind) {
    case 'crimper':
      return false;
    case 'flocker': {
      const pace = MACHINES.get(kind)!.sectionsPerMinute * UPGRADE_NUMBERS.oil.levels[state.levels.oil]!;
      if (last?.kind === 'flocker' && last.pegs.every(Boolean) && pace >= state.regulator) return true;
      // Before a Crimper, grass is only good for what is planted on it in between.
      return beforeWindow.find(({ machine }) => machine.kind === 'crimper' || STANDS[machine.kind])?.machine.kind === 'crimper';
    }
    case 'shaker':
      return !before.some(({ machine }) => STANDS[machine.kind]) && !Object.values(STANDS).some(comesRound);
    case 'weather-loft':
      // From anywhere else, the snow slides off on the way to the window.
      return !grass || spot.run !== 'stage';
    default:
      return !grass;
  }
}
