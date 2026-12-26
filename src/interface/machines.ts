/** Design numbers of machines that the interface shows. */
import { manifest } from '../content/manifest.ts';

export interface MachineFacts {
  id: string;
  steam: number;
  /** Whether it is bought from under a dust sheet, and its first machine with it. */
  isSold: boolean;
}

/** The machines a player can place, in the order of the number keys. */
export const placeable: readonly MachineFacts[] = manifest
  .filter(({ kind, design }) => kind === 'machine' && design !== null && 'placeable' in design && design.placeable === true)
  .map(({ id, design }) => {
    const { steam, unlockPrice } = design as unknown as { steam: number; unlockPrice: number };
    return { id, steam, isSold: unlockPrice > 0 };
  });

/** The steam that a machine of a kind takes. */
export function steamOf(kind: string): number {
  return placeable.find(({ id }) => id === kind)!.steam;
}
