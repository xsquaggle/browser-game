/** Design numbers of machines that the interface shows. */
import { manifest } from '../content/manifest.ts';

export interface MachineFacts {
  id: string;
  /** Sections a minute, before oil. */
  pace: number;
  steam: number;
}

/** The machines a player can place, in the order of the number keys. */
export const placeable: readonly MachineFacts[] = manifest
  .filter(({ kind, design }) => kind === 'machine' && design !== null && 'placeable' in design && design.placeable === true)
  .map(({ id, design }) => {
    const { paceSectionsPerMinute: pace, steam } = design as unknown as { paceSectionsPerMinute: number; steam: number };
    return { id, pace, steam };
  });
