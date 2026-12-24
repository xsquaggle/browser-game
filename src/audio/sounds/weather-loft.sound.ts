import type { MachineSound } from '../sound.ts';

/** Bellows. It does not strike, it breathes once for each section that passes. */
export const sound: MachineSound = {
  recording: 'weather-loft',
  level: 0.3,
  strikeAt: 0,
  breathes: true,
};
