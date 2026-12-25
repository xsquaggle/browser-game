/**
 * A carriage from outside: body, roof, platforms and the frame that they stand on.
 *
 * Its origin is the top of the rails at mid-length, with windows towards the land at -z and towards the
 * audience. The wheels are the model `carriage-truck`, because a carriage that stands on another's roof has none.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, ink, join, rod } from './kit.ts';
import { carriageBody } from './parts/carriage-body.ts';
import { CARRIAGE_SIZE, TRAIN, buffer } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

/** A bow under each side keeps a long carriage straight. It stays clear of the roof of a carriage below. */
function bow(side: number): BufferGeometry[] {
  const z = side * 1.24;
  return [
    ink(rod([[-2.9, -0.24, z], [-1.5, -0.5, z], [1.5, -0.5, z], [2.9, -0.24, z]], 0.085, { sides: 8 }), 'brass'),
    ...[-2.9, 2.9].map((x) => ink(block(0.26, 0.26, 0.3, { bevel: 0.05 }).translate(x, -0.37, side * 1.17), 'bottle')),
    ...[-1.5, 1.5].map((x) => ink(block(0.26, 0.36, 0.32, { bevel: 0.05 }).translate(x, -0.6, side * 1.17), 'bottle')),
  ];
}

/** Two long sills and what holds them apart. The vents of a roof below fit in between, and the sills hide them. */
function frame(): BufferGeometry {
  const { body, width } = CARRIAGE_SIZE;
  const long = body + 0.9;
  return join(
    ...[-1, 1].map((side) => ink(block(long, 0.36, 0.22, { bevel: 0.05 }).translate(0, -0.42, side * (width * 0.37 - 0.11)), 'bottle')),
    ...[-1, 1].map((end) => ink(block(0.2, 0.24, width * 0.74, { bevel: 0.05 }).translate(end * (long / 2 - 0.1), -0.3, 0), 'bottle')),
    ...([-1, 1] as const).flatMap((end) => [-1, 1].map((side) => buffer(end).translate(end * (body / 2 + 0.42), TRAIN.buffer - TRAIN.floor, side * 0.76))),
    ...bow(1),
    ...bow(-1),
  );
}

const build: BuildModel = () => {
  const position = new Vector3(0, TRAIN.floor, 0);
  return {
    class: 'fixture',
    parts: [
      { name: 'frame', material: 'solid', position, geometry: frame() },
      { name: 'body', material: 'solid', position, geometry: carriageBody() },
    ],
  };
};

export default build;
