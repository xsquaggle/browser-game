import type { MachineSound } from '../sound.ts';

/** Two carpet beaters that take turns. The second lands at TURN in techart's `shaker.animation.ts`. */
export const sound: MachineSound = {
  recording: 'shaker',
  level: 0.46,
  strikeAt: 0.5,
  second: { charge: 0.5, strength: 0.8, rate: 0.9 },
  note: { instrument: 'plucked', from: -7, spread: 3, level: 0.14 },
};
