import type { MachineSound } from '../sound.ts';

/** A stake into packed earth, with a wooden note on top. */
export const sound: MachineSound = {
  recording: 'planter',
  level: 0.46,
  strikeAt: 0.25,
  note: { instrument: 'marimba', from: 0, spread: 4, level: 0.26 },
};
