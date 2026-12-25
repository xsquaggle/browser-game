import type { Kind } from './content.ts';
import { FEELERS, FITTINGS, type Fitting } from './rules.ts';
import { ANY_PEGS, PLAIN_PEGS, type Situation } from './search.ts';

/**
 * What a player has at five points in a run. Steam, speed, fittings and fast shafts are what the
 * scripted players of playthrough.ts really own by then.
 */
export function situations(patterns: 'plain' | 'any'): Situation[] {
  const pegs = patterns === 'plain' ? PLAIN_PEGS : ANY_PEGS;
  const early: Kind[] = ['crimper', 'flocker', 'shepherd', 'planter'];
  const middle: Kind[] = [...early, 'village-press'];
  const spliced: Kind[] = [...middle, 'shaker'];
  const late: Kind[] = [...spliced, 'weather-loft'];
  const crate: Fitting[] = ['mallet', ...FEELERS];
  return [
    { name: 'A stage, minute 5', phase: 'stage', steam: 4, maxSpeed: 24, kinds: early, pegs, far: false, parts: [], fittings: 0, fastRuns: 0, night: false },
    { name: 'B undercroft, minute 11', phase: 'undercroft', steam: 8, maxSpeed: 36, kinds: middle, pegs, far: false, parts: ['mallet'], fittings: 1, fastRuns: 1, night: false },
    { name: 'C mountains, minute 17', phase: 'undercroft', steam: 10, maxSpeed: 36, kinds: middle, pegs, far: true, parts: crate, fittings: 3, fastRuns: 1, night: false },
    { name: 'D spliced, minute 21', phase: 'loop', steam: 10, maxSpeed: 54, kinds: spliced, pegs, far: true, parts: [...crate, 'felt'], fittings: 4, fastRuns: 1, night: true },
    { name: 'E late loop, minute 30', phase: 'loop', steam: 12, maxSpeed: 54, kinds: late, pegs, far: true, parts: FITTINGS, fittings: 7, fastRuns: 2, night: true },
  ];
}
