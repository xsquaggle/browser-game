import type { Kind } from './content.ts';
import { ANY_PEGS, NO_PEGS, PLAIN_PEGS, type Situation } from './search.ts';

/** What a player has unlocked at five points in a run, and the steam and speed they can reach. */
export function situations(pegs: 'plain' | 'any'): Situation[] {
  const patterns = pegs === 'plain' ? PLAIN_PEGS : ANY_PEGS;
  const early: Kind[] = ['crimper', 'flocker', 'planter', 'shepherd'];
  const middle: Kind[] = [...early, 'village-press'];
  const late: Kind[] = [...middle, 'weather-loft'];
  const loop: Kind[] = [...late, 'shaker'];
  return [
    { name: 'A stage, minute 5', phase: 'stage', steam: 6, maxSpeed: 20, kinds: early, pegs: NO_PEGS, far: false },
    { name: 'B undercroft, minute 12', phase: 'undercroft', steam: 11, maxSpeed: 40, kinds: middle, pegs: patterns, far: false },
    { name: 'C mountains, minute 19', phase: 'undercroft', steam: 17, maxSpeed: 60, kinds: late, pegs: patterns, far: true },
    { name: 'D spliced, minute 23', phase: 'loop', steam: 18, maxSpeed: 60, kinds: loop, pegs: patterns, far: true },
    { name: 'E late loop, minute 33', phase: 'loop', steam: 26, maxSpeed: 90, kinds: loop, pegs: patterns, far: true },
  ];
}
