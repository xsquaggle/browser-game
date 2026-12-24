/** Reads the design numbers from the game's own manifest, so that they are written down once. */
import { manifest } from '../../src/content/manifest.ts';
import type { DesignNumbers } from '../../src/content/schema.ts';

/** The machines a player places, in the order the rules number them. */
export const KINDS = [
  'crimper', 'flocker', 'planter', 'village-press', 'shepherd', 'weather-loft', 'shaker',
] as const;
export type Kind = (typeof KINDS)[number];

export function design(id: string): DesignNumbers {
  const numbers = manifest.find((entry) => entry.id === id)?.design;
  if (!numbers || 'notNeeded' in numbers) throw new Error(`${id} has no design numbers in the manifest`);
  return numbers as DesignNumbers;
}

export function number(id: string, key: string): number {
  const value = design(id)[key];
  if (typeof value !== 'number') throw new Error(`${id}.${key} is not a number`);
  return value;
}

export function list<T>(id: string, key: string): T[] {
  const value = design(id)[key];
  if (!Array.isArray(value)) throw new Error(`${id}.${key} is not a list`);
  return value as T[];
}

/** One number for each kind of machine. */
export function machineNumbers(key: string): Record<Kind, number> {
  return Object.fromEntries(KINDS.map((kind) => [kind, number(kind, key)])) as Record<Kind, number>;
}

/** Fares by what stands on the grass, in the order the rules use. */
export function sceneFares(): Record<string, number> {
  const order = ['hill', 'trees', 'houses', 'sheep'];
  const scenes = manifest.filter((entry) => entry.id.startsWith('scene-'));
  return Object.fromEntries(scenes.map(({ id }) => {
    const shows = list<string>(id, 'shows');
    return [order.filter((x) => shows.includes(x)).join('+') || 'grass', number(id, 'fare')];
  }));
}
