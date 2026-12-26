import type { Cue } from '../sound.ts';

/** The light goes on over a bay of the new Undercroft. Call it for each: twenty in a row climb from F sharp to the D nearly three octaves up. */
export const cue: Cue = {
  recording: 'press',
  level: 0.5,
  rate: 0.8,
  channel: 'effects',
  place: 'shed',
  climbs: { within: 0.4 },
  notes: { instrument: 'marimba', line: [[0, 2, 0.8]], level: 0.3 },
};
