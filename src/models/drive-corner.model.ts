/**
 * For the model room: the corner at which the shaft from the train turns the Great Wheel, with a slice of the wall that holds it.
 * In the shed it is a part of `main-drive`.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join } from './kit.ts';
import { drive } from './main-drive.model.ts';
import { AXLES, GEARS, LAY } from './parts/drive-measures.ts';
import { shuffled, span } from './parts/ironwork.ts';
import { OPENING, SHED } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

/** The side of the opening in the floor, down to where the lowest teeth have room to turn. */
const WALL = { deep: 1.2, back: 1.5, front: LAY.z + 0.5, foot: AXLES.pinion.y - GEARS.pinion.tip - 0.5 } as const;

function wall(): BufferGeometry {
  const { deep, back, front, foot } = WALL;
  const x = OPENING.right;
  const top = SHED.ground - 0.35;
  const course = (top - foot) / 7;
  const random = shuffled(5);
  // A few stones stand out a finger, as everywhere in the cellar.
  const stones = Array.from({ length: 9 }, () => {
    const [row, along] = [Math.floor(random() * 7), back + 0.7 + random() * (front - back - 1.9)];
    return ink(span([x - 0.07, foot + row * course + 0.05, along], [x + 0.1, foot + (row + 1) * course - 0.05, along + 1.2]), 'dusk', { tone: 0.2 });
  });
  return join(
    ink(block(deep, top - foot, front - back, { bevel: 0.1 }).translate(x + deep / 2, foot, (front + back) / 2), 'dusk', { tone: 0.02 }),
    ink(block(deep + 0.3, 0.4, front - back + 0.3, { bevel: 0.1 }).translate(x + deep / 2, top - 0.02, (front + back) / 2), 'dusk', { tone: 0.35 }),
    ...stones,
  );
}

const build: BuildModel = () => {
  const { parts } = drive(48);
  return { class: 'fixture', parts: [...parts, { name: 'wall', material: 'solid', geometry: wall() }] };
};

export default build;
