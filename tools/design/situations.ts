import type { Kind } from './content.ts';
import { ANY_PEGS, PLAIN_PEGS, type Situation } from './search.ts';

/**
 * What a player has at five points in a run. Steam, speed, oil and paste are what the scripted
 * players of playthrough.ts really own by then, because the late game looks quite different
 * with a fast belt and slow machines.
 */
export function situations(patterns: 'plain' | 'any'): Situation[] {
  const pegs = patterns === 'plain' ? PLAIN_PEGS : ANY_PEGS;
  const early: Kind[] = ['crimper', 'flocker', 'shepherd', 'planter'];
  const middle: Kind[] = [...early, 'village-press'];
  const spliced: Kind[] = [...middle, 'shaker'];
  const late: Kind[] = [...spliced, 'weather-loft'];
  return [
    { name: 'A stage, minute 5', phase: 'stage', steam: 4, maxSpeed: 24, kinds: early, pegs, far: false, oil: 0, paste: 0 },
    { name: 'B undercroft, minute 11', phase: 'undercroft', steam: 9, maxSpeed: 36, kinds: middle, pegs, far: false, oil: 1, paste: 0 },
    { name: 'C mountains, minute 17', phase: 'undercroft', steam: 12, maxSpeed: 36, kinds: middle, pegs, far: true, oil: 1, paste: 1 },
    { name: 'D spliced, minute 21', phase: 'loop', steam: 12, maxSpeed: 54, kinds: spliced, pegs, far: true, oil: 2, paste: 1 },
    { name: 'E late loop, minute 30', phase: 'loop', steam: 16, maxSpeed: 54, kinds: late, pegs, far: true, oil: 2, paste: 1 },
  ];
}
