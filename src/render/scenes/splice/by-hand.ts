/** The lever of the splicer, for a player who would rather pull it than buy the ticket. */
import { Box3 } from 'three';
import { tuning } from '../../../content/tuning.ts';
import { SPLICER } from '../../../models/parts/splicer-measures.ts';
import { mainStrip, rollShare } from '../../../sim/index.ts';
import { WAITS, behind } from '../../../techart/animations/splicer.animation.ts';
import type { BuildLink } from '../../builder.ts';
import type { Handle } from '../../handles.ts';

/** Metres to spare round it on every side. It is far away from where the player usually looks from. */
const ROOM = 0.5;

const box = new Box3();

/** Sews the strip. */
export function splicerLever(link: BuildLink): Handle {
  return {
    from: 'shed',
    onSpace: false,
    once: true,
    reach(state) {
      const { joined, path } = mainStrip(state);
      const isOpen = path.pieces.some(({ id }) => id === 'floor');
      if (joined || !isOpen || rollShare(state) > tuning.belt.rollWarningShares[0]) return null;
      const { x, y, z, length } = SPLICER.lever;
      const at = path.x + x - behind(WAITS);
      // It leans to the left while it waits.
      box.min.set(at - length * 0.6 - ROOM, path.y + y - ROOM, z - ROOM);
      box.max.set(at + ROOM, path.y + y + length + ROOM, z + ROOM);
      return box;
    },
    hold: () => void link.dispatch({ type: 'splice' }),
  };
}
