import type { MachineSound } from '../sound.ts';

/** Padded beaters under canvas, rippling along the camshaft. */
export const sound: MachineSound = {
  recording: 'shaker',
  level: 0.46,
  strikeAt: 0.5,
  ripple: [
    [0.125, 0.7],
    [0.25, 0.5],
  ],
  note: { instrument: 'plucked', from: -7, spread: 3, level: 0.14 },
};
