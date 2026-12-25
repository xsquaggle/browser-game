/** Prices, unlocks and upgrades as the scripted players see them, read from the manifest. */
import { manifest } from '../../src/content/manifest.ts';
import { tuning } from '../../src/content/tuning.ts';
import { design, list, machineNumbers, number } from './content.ts';
import { RULES, type Rules } from './rules.ts';

export const MACHINE_PRICE = machineNumbers('price');
export const PRICE_GROWTH = tuning.machines.priceGrowth;
export const ROLL = number('roll', 'sections');
export const STATION_PRICES = list<number>('station', 'partPrices');

export type Upgrade = 'carriage' | 'boiler' | 'gearing' | 'oil' | 'paste';
const LEVELS: Record<Upgrade, string> = {
  carriage: 'passengers',
  boiler: 'steam',
  gearing: 'fastestSectionsPerMinute',
  oil: 'paceMultiplier',
  paste: 'setSecondsMultiplier',
};
interface Steps {
  prices: number[];
  /** What each level gives, starting with what the player has at first. */
  levels: number[];
  /** What must be unlocked before each step. A single entry covers all of them. */
  needs: string[];
}
export const UPGRADES = Object.fromEntries(
  (Object.keys(LEVELS) as Upgrade[]).map((id) => [id, {
    prices: list<number>(id, 'prices'),
    levels: list<number>(id, LEVELS[id]),
    needs: 'needs' in design(id) ? list<string>(id, 'needs') : [],
  }]),
) as Record<Upgrade, Steps>;

/** Unlocks come one at a time, each waiting under a dust sheet that shows its price. */
export const UNLOCKS = manifest
  .filter(({ id, design: d }) => d !== null && 'unlockPrice' in d && id !== 'shaker')
  .map(({ id, design: d }) => ({
    id,
    price: number(id, 'unlockPrice'),
    order: number(id, 'unlockOrder'),
    needs: d !== null && 'needs' in d ? list<string>(id, 'needs') : [],
  }))
  .sort((a, b) => a.order - b.order);

export function rulesFor(oil: number, paste: number): Rules {
  const faster = UPGRADES.oil.levels[oil]!;
  const pace = Object.fromEntries(
    Object.entries(RULES.pace).map(([kind, by]) => [kind, by * faster]),
  ) as Rules['pace'];
  const by = UPGRADES.paste.levels[paste]!;
  const { trees, houses, sheep } = RULES.setSeconds;
  return { ...RULES, pace, setSeconds: { trees: trees * by, houses: houses * by, sheep: sheep * by } };
}
