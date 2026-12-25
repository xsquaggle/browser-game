import type { Refusal } from '../sim/index.ts';
import { fill, labels } from '../words/index.ts';
import { coins } from './figures.ts';

/**
 * Why something was refused. `short` is what is missing if the reason is money, `kind` the machine or the
 * delivery in question, and `run` where it was to go.
 */
export function refusalText(reason: Refusal, { short = 0, kind = '', run = '' } = {}): string {
  if (reason === 'money') return fill(labels.refusals.money, { n: coins(Math.max(1, Math.ceil(short))) });
  if (reason === 'wrong-way-up' && kind === 'shaker') return labels.refusals['wrong-way-up-shaker'];
  if (reason === 'taken' && kind === 'night-carriage') return labels.refusals['taken-night'];
  if (reason === 'train' && run === 'return') return labels.refusals['train-night'];
  return labels.refusals[reason];
}
