import type { Refusal } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { coins } from './figures.ts';

/** Why something was refused. `short` is what is missing if the reason is money, and `kind` the machine in question. */
export function refusalText(reason: Refusal, { short = 0, kind = '' } = {}): string {
  if (reason === 'money') return fill(labels.refusals.money, { n: coins(Math.max(1, Math.ceil(short))) });
  if (reason === 'wrong-way-up' && kind === 'shaker') return labels.refusals['wrong-way-up-shaker'];
  return labels.refusals[reason];
}
