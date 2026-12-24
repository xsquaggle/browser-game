import type { MachineSound } from '../sound.ts';

/** A puff of charge, and grass leaping up. The bell on the gantry gives the note. */
export const sound: MachineSound = {
  recording: 'flocker',
  level: 0.34,
  strikeAt: 0.5,
  note: { instrument: 'celesta', from: 12, spread: 4, level: 0.13 },
};
