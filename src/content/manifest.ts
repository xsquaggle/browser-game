import type { ManifestEntry } from './schema.ts';

/**
 * Every resource, machine, upgrade and unlock in the game. Plain data only.
 *
 * Fill in the fields your discipline owns and leave the rest alone. Keep one field
 * per line, so that two people editing the same entry do not conflict. To add an
 * entry, copy this and leave the fields you do not own as null:
 *
 *   {
 *     id: 'example-id',
 *     kind: 'machine',
 *     name: null,
 *     description: null,
 *     design: null,
 *     introducedBy: null,
 *     model: null,
 *     animation: null,
 *     icon: null,
 *     sound: null,
 *   },
 *
 * `npm run manifest` lists what is empty and who owns it.
 */
export const manifest: readonly ManifestEntry[] = [];
