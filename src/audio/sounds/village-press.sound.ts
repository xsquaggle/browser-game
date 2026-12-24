import type { MachineSound } from '../sound.ts';

/** A drop hammer, then the clatter of a village unfolding. */
export const sound: MachineSound = {
  recording: 'village-press',
  level: 0.72,
  strikeAt: 0,
  note: { instrument: 'drum', from: 0, spread: 1, level: 0.34 },
};
