/** Sizes that the night carriage, the light in it and its passengers have in common. */
import type { Coach } from './carriage-body.ts';
import { TRAIN } from './train-parts.ts';

/** The night carriage stands on its wheels here, like the day carriage. In the works it hangs the other way up. */
export const NIGHT_COACH: Coach = {
  length: 10.26,
  body: 9.7,
  width: 2.26,
  eaves: 2.55,
  roof: 3.25,
  gap: 0.2,
  // The post in the middle is broad and flat, because the crane takes hold of the carriage there.
  window: { places: [-3.7, -1.3, 1.3, 3.7], width: 1.92, tall: 1.42, height: 1.61, round: 0.42, steps: 10 },
  wall: 'midnight',
  // Away from the edge between body and moonlight, where a wall is all grain.
  tone: -0.16,
  shade: 0,
  lines: [['brass', 0.68, 0.05, 0.045], ['brass', 2.46, 0.05, 0.045]],
  pane: 'glow',
  vents: [],
  ladder: false,
  ring: null,
};

/** Height of its floor above the rails, and of the berth on which they sit, above that floor. */
export const NIGHT_FLOOR = TRAIN.floor;
export const BERTH = 0.75;

/** Somebody's place in the night carriage, as it stands on its wheels. */
export interface Place {
  /** What a message is signed with. */
  hat: string;
  model: string;
  /** Along the carriage. The one who leans out sits further back in the row than in the picture. */
  x: number;
  /** How far this person leans over, in radians, towards +x. Nobody sits quite straight, or a row of caps is a row of skittles. */
  lean: number;
  /** Hangs out of the window over the sill, instead of sitting with their back to it. */
  out?: true;
}

const [a, b, c, d] = NIGHT_COACH.window.places as readonly [number, number, number, number];
/**
 * Three, two, two and three to a window. No two neighbours have the same cap. In the works, the last one hangs at the left.
 * The camera of the shed looks from there, and a post hides whoever sits close to the left edge of a window.
 */
export const PLACES: readonly Place[] = [
  { hat: 'sleeper-6', model: 'sleeper-10', x: a - 0.55, lean: 0.12 },
  { hat: 'sleeper-5', model: 'sleeper-9', x: a - 0.04, lean: 0.03 },
  { hat: 'sleeper-4', model: 'sleeper-8', x: a + 0.48, lean: 0.12 },
  { hat: 'sleeper-3', model: 'sleeper-7', x: b - 0.64, lean: -0.12 },
  { hat: 'bear', model: 'sleeper-4', x: b + 0.34, lean: 0.05 },
  { hat: 'sleeper-1', model: 'sleeper', x: c - 0.5, lean: -0.22 },
  { hat: 'curlers', model: 'sleeper-3', x: c + 0.48, lean: 0.1 },
  { hat: 'sleeper-2', model: 'sleeper-6', x: d - 0.66, lean: -0.16 },
  { hat: 'nightcap', model: 'sleeper-2', x: d - 0.04, lean: 0, out: true },
  { hat: 'eye-mask', model: 'sleeper-5', x: d + 0.46, lean: -0.02 },
];
