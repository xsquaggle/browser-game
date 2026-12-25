/** The same signs that tickets carry, small and in one ink, for the line that names a loss. On 16 by 20. */
import type { Icon } from '../icon.ts';
import type { Cause } from '../journal.ts';
import { box } from './shapes.ts';

/** Runs the other way round, which leaves it empty. */
const hole = 'M4 10a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z';

const signs = {
  repeat: [['brass', 'M0 0H9L6 4L10 8L6 12L10 16L7 20H0Z']],
  seen: [['lilac', `M0 0H16V20H0Z${hole}`]],
  thin: [['brass', box(0, 0, 3.5, 20) + box(6.2, 0, 3.5, 20) + box(12.4, 0, 3.5, 20)]],
  bare: [['brass', 'M0 0H16V20H0ZM2.5 2.5V17.5H13.5V2.5Z']],
  muddle: [['lilac', box(0, 0, 11, 14)], ['brass', box(5, 6, 11, 14)]],
} as const satisfies Record<string, Icon>;

export function signOf(cause: Cause): Icon {
  if (cause === 'repeat' || cause === 'bare' || cause === 'muddle') return signs[cause];
  return cause.startsWith('thin') ? signs.thin : signs.seen;
}
