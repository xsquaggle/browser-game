import type { MachineSound } from '../sound.ts';

/** Two lobed rollers bite into canvas. The low, steady foot of the band. */
export const sound: MachineSound = {
  recording: 'crimper',
  level: 0.62,
  strikeAt: 0,
  note: { instrument: 'marimba', from: -14, spread: 2, level: 0.3 },
};
