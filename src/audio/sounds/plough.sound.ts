import type { FittingSound } from '../sound.ts';

/**
 * A blade that runs ahead of the Crimper and shoves off whatever stands. What it pushes is heard
 * again where it lands. Where pegs begin, the blade comes down with a knock.
 */
export const sound: FittingSound = {
  recording: 'plough',
  level: 0.4,
  when: 'shoved',
  lands: { recording: 'seat', level: 0.2 },
};
