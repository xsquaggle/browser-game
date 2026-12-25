/**
 * Everything within a carriage's walls. It stands exactly where its carriage stands, and is a model
 * of its own because only the lowest storey is ever entered: the others show `far`.
 */
import { Vector3 } from 'three';
import { HANGING, carriageInside, hangings, insideFromAfar } from './parts/carriage-inside.ts';
import { TRAIN } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'inside', material: 'solid', position: new Vector3(0, TRAIN.floor, 0), castsShadow: false, geometry: carriageInside() },
    { name: 'hanging', material: 'solid', position: new Vector3(0, TRAIN.floor + HANGING.y, HANGING.z), castsShadow: false, geometry: hangings() },
  ],
  far: insideFromAfar().translate(0, TRAIN.floor, 0),
});

export default build;
