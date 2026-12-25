import type { Cue } from '../sound.ts';

/** An upper carriage touches the rails behind the others. Play it at the touch, once for each. */
export const cue: Cue = {
  recording: 'coupled',
  level: 0.75,
  channel: 'effects',
  place: 'shed',
};
