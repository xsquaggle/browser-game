/** NEUTRAL TEST SHAPE. Delete once a real resource exists. */
import { IcosahedronGeometry } from 'three';
import { join, paint } from './kit.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => [
  {
    name: 'body',
    material: 'solid',
    geometry: join([paint(new IcosahedronGeometry(0.14).translate(0, 0.14, 0), '#ececec')]),
  },
];

export default build;
