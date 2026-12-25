/** Design numbers of machines that the interface shows. */
import { manifest } from '../content/manifest.ts';

export interface MachineFacts {
  id: string;
  steam: number;
}

/** The machines a player can place, in the order of the number keys. */
export const placeable: readonly MachineFacts[] = manifest
  .filter(({ kind, design }) => kind === 'machine' && design !== null && 'placeable' in design && design.placeable === true)
  .map(({ id, design }) => {
    const { steam } = design as unknown as { steam: number };
    return { id, steam };
  });

/** The steam that a machine of a kind takes. */
export function steamOf(kind: string): number {
  return placeable.find(({ id }) => id === kind)!.steam;
}
