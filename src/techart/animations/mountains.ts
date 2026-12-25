/**
 * How the mountain strip arrives, second-hand: slid in from behind the right end wall. Its frame, its
 * wheels, its nets and its land move together, so whoever draws them adds this to their place.
 */
const WAY = 95;

/** How far to the right it all still stands, for an `amount` from 0, unseen, to 1, in place. */
export const beside = (amount: number): number => WAY * (1 - Math.max(0, Math.min(1, amount))) ** 3;
