/** The shears hang open over the strip, and wait for a hand. */
import { Box3 } from 'three';
import { TICKS_PER_SECOND } from '../../../sim/index.ts';
import type { ReadonlyState } from '../../../sim/index.ts';
import type { BuildLink } from '../../builder.ts';
import type { Handle } from '../../handles.ts';
import { SILENCE } from './silence.ts';

/** A click that comes as the blades swing open still counts, but one that was meant for something else does not. */
const EARLY = 0.6;
/** All of the open shears with some room to spare, from the stage's left end. */
const REACH = { min: [-3.4, -1, -3.8], max: [1.8, 7.4, 3.8] } as const;

const box = new Box3();

const isReady = ({ arrival, arrivalSince, tick }: ReadonlyState): boolean =>
  arrival === 'arrived' && tick - arrivalSince >= (SILENCE.ready - EARLY) * TICKS_PER_SECOND;

/** Cuts the strip. */
export function shears(link: BuildLink): Handle {
  return {
    from: 'shot',
    onSpace: true,
    once: true,
    reach(state, { stage: { from, y } }) {
      if (!isReady(state)) return null;
      const { min, max } = REACH;
      box.min.set(from + min[0], y + min[1], min[2]);
      box.max.set(from + max[0], y + max[1], max[2]);
      return box;
    },
    hold: () => void link.dispatch({ type: 'cut' }),
  };
}
