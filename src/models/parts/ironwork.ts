/** Plain shapes for the building, which is large, far away and mostly in the dark. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Path, Shape, ShapeGeometry, Vector2 } from 'three';
import { plate } from '../kit.ts';

type Point = readonly [x: number, y: number];

/** A box standing on y = 0 without a bevel, 12 triangles. For edges nobody gets close to. */
export function slab(width: number, height: number, depth: number): BufferGeometry {
  return new BoxGeometry(width, height, depth).translate(0, height / 2, 0);
}

/** A slab between two corners given in any order. */
export function span(from: readonly [number, number, number], to: readonly [number, number, number]): BufferGeometry {
  const size = from.map((value, axis) => Math.abs(to[axis]! - value));
  const middle = from.map((value, axis) => (to[axis]! + value) / 2);
  return new BoxGeometry(...(size as [number, number, number])).translate(...(middle as [number, number, number]));
}

/** A flat outline facing +z, one side only. */
export function sheet(outline: readonly Point[], holes: readonly Path[] = []): BufferGeometry {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  shape.holes.push(...holes);
  return new ShapeGeometry(shape, 12);
}

/** Points along part of a circle, in degrees, counted against the clock from +x. */
export function arc(x: number, y: number, radius: number, from: number, to: number, steps: number): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });
}

/** An opening with a round top, from its foot to its crown, against the clock from the lower right. */
export function archway(width: number, foot: number, crown: number, steps = 12): [number, number][] {
  const radius = width / 2;
  return [[radius, foot], ...arc(0, crown - radius, radius, 0, 180, steps), [-radius, foot]];
}

export function pathOf(points: readonly Point[]): Path {
  return new Path(points.map(([x, y]) => new Vector2(x, y)));
}

/** An outline of many short steps, moved outwards by so much. The points go against the clock. */
export function widened(outline: readonly (readonly [number, number])[], by: number): [number, number][] {
  return outline.map(([x, y], i) => {
    const [x0, y0] = outline.at(i - 1)!;
    const [x1, y1] = outline[(i + 1) % outline.length]!;
    const length = Math.hypot(x1 - x0, y1 - y0);
    return [x + ((y1 - y0) / length) * by, y - ((x1 - x0) / length) * by];
  });
}

/** A flat ring facing z, with a rectangular section and cut edges. */
export function ring(outer: number, inner: number, depth: number, sides: number, bevel = 0.05): BufferGeometry {
  const shape = new Shape(arc(0, 0, outer, 0, 360, sides).slice(0, -1).map(([x, y]) => new Vector2(x, y)));
  return plate(shape, depth, { bevel, holes: [pathOf(arc(0, 0, inner, 360, 0, sides).slice(0, -1))] });
}

/** A surface given by a function of u and v, from 0 to 1. Faces the side from which u runs right and v runs up. */
export function surface(columns: number, rows: number, at: (u: number, v: number) => readonly [number, number, number]): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) positions.push(...at(column / columns, row / rows));
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const c = a + columns + 1;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The same thing seen in a mirror that stands on x = 0. Changes the geometry it is given. */
export function mirrored(geometry: BufferGeometry): BufferGeometry {
  for (const name of ['position', 'normal']) {
    const values = geometry.getAttribute(name);
    for (let i = 0; i < values.count; i++) values.setX(i, -values.getX(i));
  }
  // Turned inside out, every triangle has to run the other way round.
  const index = geometry.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  return geometry;
}

/** The same numbers in every build, so that a scattered detail stays where it was approved. */
export function shuffled(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
