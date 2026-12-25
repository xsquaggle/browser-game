import { animations, icons, models, sounds } from './assets.ts';
import type { Exceptions } from './assets.ts';
import { entries } from './entries.ts';
import type { EntryId } from './entries.ts';
import { names } from './names.ts';
import type { ManifestEntry } from './schema.ts';

/**
 * Everything in the game, with all that belongs to it. Everybody reads this list and nobody edits
 * it, because it is put together from one file for each discipline:
 *
 *   entries.ts   what there is, its design numbers and when it appears   Game design
 *   names.ts     names and descriptions                                  World and writing
 *   assets.ts    exceptions to "an entry uses the file named after it"   whoever makes the files
 *
 * `npm run manifest` lists what is still missing and who owes it.
 */
export const manifest: readonly ManifestEntry[] = entries.map(({ id, ...design }) => ({
  id,
  ...design,
  ...(names[id] ?? { name: null, description: null }),
  model: assetOf(models, id),
  animation: assetOf(animations, id),
  icon: assetOf(icons, id),
  sound: assetOf(sounds, id),
}));

/** The file an entry uses. An exception for one entry goes before one for many. */
export function assetOf(exceptions: Exceptions, id: EntryId): string | { notNeeded: string } {
  const pattern = Object.keys(exceptions).find((key) => key.endsWith('*') && id.startsWith(key.slice(0, -1)));
  return exceptions[id] ?? exceptions[pattern as EntryId] ?? id;
}
