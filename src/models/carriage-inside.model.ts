/**
 * Everything within a carriage's walls. It stands exactly where its carriage stands, and is a model
 * of its own because only the lowest storey is ever entered: the others show `far`.
 */
import { Vector3 } from 'three';
import { carriageInside, hangings, insideFromAfar } from './parts/carriage-inside.ts';
import { TRAIN } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => {
  const [others, left, right] = hangings();
  const hanging = (name: string, { place, geometry }: typeof others & object) =>
    ({ name, material: 'solid', position: place.setY(place.y + TRAIN.floor), castsShadow: false, geometry }) as const;
  return {
    class: 'fixture',
    parts: [
      { name: 'inside', material: 'solid', position: new Vector3(0, TRAIN.floor, 0), castsShadow: false, geometry: carriageInside() },
      hanging('labels', others!),
      hanging('label-left', left!),
      hanging('label-right', right!),
    ],
    far: insideFromAfar().translate(0, TRAIN.floor, 0),
  };
};

export default build;
