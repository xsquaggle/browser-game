/**
 * The spatter of an airbrush, as a tile of thresholds. Where a tone passes the
 * threshold there is ink. Light tones give a few round dots of uneven size, middle
 * tones run together, and dark tones leave small gaps, as sprayed ink does.
 */

/** Width and height of the tile in texels, and the usual distance between two dots. */
export const GRAIN_SIZE = 128;
const SPACING = 3.6;

/** Every value from 0 to 255 occurs equally often, so a tone covers exactly its share. */
export function createGrain(): Uint8Array {
  const size = GRAIN_SIZE;
  const across = Math.floor(size / SPACING);
  const cell = size / across;

  let seed = 20;
  const random = (): number => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  // One dot per cell, shifted about, so that there are no gaps, clumps or rows.
  const dots = Array.from({ length: across * across }, (_, i) => ({
    x: ((i % across) + 0.5 + (random() - 0.5) * 0.95) * cell,
    y: (Math.floor(i / across) + 0.5 + (random() - 0.5) * 0.95) * cell,
    reach: 0.55 + random() * 1.25,
  }));

  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const column = Math.floor(x / cell);
      const row = Math.floor(y / cell);
      let nearest = Infinity;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const dot = dots[((row + dy + across) % across) * across + ((column + dx + across) % across)]!;
          const away = Math.hypot(wrap(x + 0.5 - dot.x, size), wrap(y + 0.5 - dot.y, size));
          nearest = Math.min(nearest, away / dot.reach);
        }
      }
      height[y * size + x] = nearest;
    }
  }

  const order = Array.from(height.keys()).sort((a, b) => height[a]! - height[b]!);
  const grain = new Uint8Array(size * size);
  order.forEach((texel, rank) => {
    grain[texel] = Math.floor((rank * 256) / order.length);
  });
  return grain;
}

/** The short way round a tile that repeats. */
function wrap(distance: number, size: number): number {
  return distance - Math.round(distance / size) * size;
}
