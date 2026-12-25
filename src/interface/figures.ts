/** How amounts are written. */
import { fill, labels } from '../words/index.ts';

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

/** An amount of money: rounded down, so that it never says more than there is. */
export function coins(amount: number): string {
  return whole.format(Math.floor(amount + 1e-6));
}

/** A rate or a fare, with pence while it is small. */
export function fine(amount: number): string {
  return amount < 9.995 ? amount.toFixed(2).replace(/\.00$/, '') : whole.format(amount);
}

export function pounds(amount: number): string {
  return fill(labels.units.money, { n: coins(amount) });
}

/** What something costs. */
export function price(amount: number): string {
  return amount > 0 ? pounds(amount) : labels.shop.free;
}

/** As short as possible, for the space under a ticket. */
export function brief(amount: number): string {
  const size = Math.abs(amount);
  if (size < 9.95) return size.toFixed(1).replace(/\.0$/, '');
  if (size < 9999.5) return whole.format(size);
  return `${(size / 1000).toFixed(size < 99_950 ? 1 : 0)}k`;
}

/** A difference, with its sign. */
export function signed(amount: number): string {
  return `${amount < 0 ? '−' : '+'}${brief(amount)}`;
}

export function percent(share: number): string {
  return fill(labels.units.share, { n: Math.round(share * 100) });
}
