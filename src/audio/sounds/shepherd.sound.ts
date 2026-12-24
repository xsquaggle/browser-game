import type { MachineSound } from '../sound.ts';

/** Rope, pulley and a soft landing. Now and then the sheep has a say. */
export const sound: MachineSound = {
  recording: 'shepherd',
  level: 0.42,
  strikeAt: 0.75,
  note: { instrument: 'plucked', from: 4, spread: 3, level: 0.16 },
  occasionally: { recording: 'sheep', level: 0.3, every: 13 },
};
