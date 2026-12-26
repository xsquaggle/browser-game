import type { Cue } from '../sound.ts';

/** The conductor punches a clover into the ticket of lessons: jaws bite, jaws spring open. Ten in a row climb from B to the D over an octave above. */
export const cue: Cue = {
  level: 0.38,
  channel: 'effects',
  place: 'page',
  parts: [
    { recording: 'punch', after: 0, level: 1 },
    { recording: 'punch', after: 0.085, level: 0.8 },
  ],
  climbs: { within: 300, steps: 9 },
  notes: { instrument: 'marimba', line: [[0.34, 5, 0.8]], level: 0.1 },
};
