/** What houses and churches are made of: soft roofs, pale walls and lit windows. */
import { BoxGeometry, BufferAttribute, BufferGeometry, PlaneGeometry, Shape } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { block, crease, ink, join, plate } from '../kit.ts';
import type { Detail } from './relief.ts';

/** Walls go this far into the ground, so that a house on a slope stands on it and not over it. */
export const CELLAR = 0.32;

export interface RoofShape {
  /** Along the ridge, which runs along x, and across it. The eaves are part of it. */
  length: number;
  depth: number;
  height: number;
  /** How far the middle of the ridge hangs down. Old roofs do. */
  sag?: number;
  /** How far both ends of the ridge are cut back, for a roof with four slopes. */
  hip?: number;
  thick?: number;
}

const GRID = { near: { across: 8, along: 4 }, far: { across: 4, along: 1 } };

/** Height of a roof's surface, from 0 at the eaves to 1 at the ridge. It flattens towards the eaves. */
export const slope = (across: number) => (1 - Math.abs(across)) ** 1.35;

/** A roof as thick as a loaf, crisp along the ridge and hollow in its slopes. Its eaves lie at y = 0. */
export function roof({ length, depth, height, sag = 0.06, hip = 0, thick = 0.1 }: RoofShape, detail: Detail = 'near'): BufferGeometry {
  const grid = GRID[detail];
  const at = (u: number, v: number, down: number): [number, number, number] => {
    const up = slope(v);
    return [u * (length / 2 - hip * up), up * height - sag * (1 - u * u) * up - down, v * (depth / 2 - down * 0.2)];
  };
  const positions: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  const across = (i: number) => (i / grid.across) * 2 - 1;
  const along = (j: number) => (j / grid.along) * 2 - 1;
  for (let i = 0; i < grid.across; i++) {
    const [v, w] = [across(i), across(i + 1)];
    for (let j = 0; j < grid.along; j++) {
      const [u, t] = [along(j), along(j + 1)];
      quad(at(u, v, 0), at(u, w, 0), at(t, w, 0), at(t, v, 0));
    }
    if (detail === 'near') quad(at(-1, v, thick), at(1, v, thick), at(1, w, thick), at(-1, w, thick));
    quad(at(1, v, 0), at(1, w, 0), at(1, w, thick), at(1, v, thick));
    quad(at(-1, w, 0), at(-1, v, 0), at(-1, v, thick), at(-1, w, thick));
  }
  for (let j = 0; j < grid.along; j++) {
    const [u, t] = [along(j), along(j + 1)];
    quad(at(u, 1, 0), at(u, 1, thick), at(t, 1, thick), at(t, 1, 0));
    quad(at(t, -1, 0), at(t, -1, thick), at(u, -1, thick), at(u, -1, 0));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  return ink(crease(geometry, 0.6), 'vermilion', { tone: ({ y }) => (y / height - 0.45) * 0.3 });
}

/** Four walls from `floor` up to the eaves, and the two gables. They end just inside a roof that sits on them. */
export function walls(length: number, depth: number, height: number, { depth: wide, height: rise }: RoofShape, detail: Detail = 'near', floor = -CELLAR): BufferGeometry {
  const [x, z] = [length / 2, depth / 2];
  const steps = GRID[detail].across;
  const gable: [number, number][] = Array.from({ length: steps + 1 }, (_, i) => {
    const across = (1 - (i / steps) * 2) * z;
    return [across, height + slope(across / (wide / 2)) * rise - 0.09];
  });
  const top = gable[0]![1];
  const outline: [number, number][] = [[-z, floor], [z, floor], ...gable, [-z, floor]];
  const positions: number[] = [];
  for (const side of [1, -1]) {
    const [a, b, c, d] = [[-x * side, floor, z * side], [x * side, floor, z * side], [x * side, top, z * side], [-x * side, top, z * side]];
    positions.push(...a!, ...b!, ...c!, ...a!, ...c!, ...d!);
    for (let i = 0; i < outline.length - 1; i++) {
      const [from, to] = side > 0 ? [outline[i + 1]!, outline[i]!] : [outline[i]!, outline[i + 1]!];
      positions.push(x * side, height * 0.6, 0, x * side, from[1], from[0], x * side, to[1], to[0]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  return ink(crease(geometry), 'paper', { tone: 0.06 });
}

/** From far away a window is one flat patch. */
export const patch = (x: number, y: number, z: number, wide: number, high: number, turn = 0): BufferGeometry =>
  ink(crease(new PlaneGeometry(wide, high)), 'litPane').rotateY(turn).translate(x, y, z);

/** Two panes side by side, lit from within once it is night. It faces +z. */
export function casement(x: number, y: number, z: number, size = 0.2): BufferGeometry {
  const pane = (side: number) => {
    const box = new BoxGeometry(size * 0.44, size * 1.15, 0.03);
    return ink(crease(box), 'litPane').translate(side * size * 0.28, 0, 0);
  };
  return join(pane(-1), pane(1)).translate(x, y, z);
}

/** A round-headed window or door that stands on y = 0 and faces +z. */
export const arch = (wide: number, high: number, name: InkName = 'litPane'): BufferGeometry => {
  const shape = new Shape();
  shape.moveTo(-wide / 2, 0);
  shape.lineTo(wide / 2, 0);
  shape.lineTo(wide / 2, high - wide / 2);
  shape.absarc(0, high - wide / 2, wide / 2, 0, Math.PI, false);
  shape.closePath();
  return ink(plate(shape, 0.04, { bevel: 0, steps: 5 }), name);
};

/** A pot on a stack, a little crooked. */
export function chimney(x: number, z: number, from: number, to: number, wide = 0.2, detail: Detail = 'near'): BufferGeometry {
  if (detail === 'far') {
    return join(
      ink(crease(new BoxGeometry(wide, to - from, wide)), 'timber').translate(0, (to - from) / 2, 0),
      ink(crease(new BoxGeometry(wide * 1.15, 0.07, wide * 1.15)), 'paper').translate(0, to - from + 0.03, 0),
    ).translate(x + 0.02, from, z);
  }
  return join(
    ink(block(wide, to - from, wide, { bevel: 0.02, taper: 0.84, lean: [0.03, 0] }), 'timber'),
    ink(block(wide * 1.15, 0.07, wide * 1.15, { bevel: 0.02 }).translate(0.03, to - from - 0.01, 0), 'paper'),
  ).translate(x, from, z);
}

export const door = (x: number, z: number, wide = 0.2, high = 0.38): BufferGeometry =>
  ink(crease(new BoxGeometry(wide, high + 0.2, 0.04)), 'bottle').translate(x, high / 2 - 0.1, z);
