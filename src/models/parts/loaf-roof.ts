/** The cream roof that the carriages and the locomotive's cab share: one thick shell that dips at both ends, like the crust of a loaf. */
import type { BufferGeometry } from 'three';
import { ink, join } from '../kit.ts';
import { loft } from './loft.ts';

/** Half of the outline across, from the eaves up to the ridge. */
export function arch(half: number, rise: number, steps: number): [z: number, y: number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * (Math.PI / 2);
    return [Math.cos(angle) ** 0.82 * half, Math.sin(angle) ** 0.9 * rise];
  });
}

interface Roof {
  /** Half of its length along x, and of its width. */
  reach: number;
  half: number;
  /** Heights of its lowest edge and of its ridge. */
  low: number;
  top: number;
  /** The share of each half that is straight. The rest dips. */
  straight?: number;
}

export function loafRoof({ reach, half, low, top: ridge, straight = 0.86 }: Roof): BufferGeometry {
  const rise = ridge - low;
  const dips = [0, 0.36, 0.68, 0.89, 1].map((share) => straight + share * (1 - straight));
  const stations = [...dips.map((at) => -at).reverse(), ...dips];
  const outlines = stations.map((at) => {
    const past = Math.max(0, (Math.abs(at) - straight) / (1 - straight));
    const height = rise * (1 - 0.42 * past ** 2.4);
    const across = half * (1 - 0.05 * past ** 3);
    const over = arch(across, height, 9);
    const under = arch(across - 0.09, height - 0.09, 5).map(([z, y]) => [z, y] as [number, number]);
    const ring = [...over, ...[...over].reverse().slice(1).map(([z, y]) => [-z, y] as [number, number]), ...under.map(([z, y]) => [-z, y] as [number, number]), ...[...under].reverse().slice(1)];
    return ring.map(([z, y]) => [at * reach, low + y, z] as const);
  });
  // The ends are open rings, so they are closed by the thickness of the crust alone.
  const skin = loft(outlines, { caps: false, flip: true });
  const edge = (at: number) => {
    const outline = outlines[at]!;
    const top = 19;
    const outer = outline.slice(0, top);
    const under = outline.slice(top).reverse();
    const inner = outer.map((_, i) => under[Math.round((i / (top - 1)) * (under.length - 1))]!);
    return loft([outer, inner], { closed: false, flip: at !== 0 });
  };
  return join(ink(skin, 'paper'), ink(edge(0), 'paper'), ink(edge(outlines.length - 1), 'paper'));
}

