import type { MachineSound } from '../sound.ts';

/** Straps squeeze a cloud, and it snows for as long as SNOWS_UNTIL in techart's `weather-loft.animation.ts`. */
export const sound: MachineSound = {
  recording: 'weather-loft',
  level: 0.26,
  strikeAt: 0,
  breathesUntil: 0.6,
};
