/**
 * The next shed, at the far end of the page. It is the same shed seen in a mirror, its doors stand
 * open, and it is dark inside, as this one was.
 *
 * The origin is its own house, so its front faces +x.
 */
import { join } from './kit.ts';
import { mirrored } from './parts/ironwork.ts';
import { outside } from './parts/outside.ts';
import { DOOR } from './parts/shed-measures.ts';
import { DOOR_X, leaves } from './shed-doors.model.ts';
import type { BuildModel } from './types.ts';

const OPEN = (105 * Math.PI) / 180;

const build: BuildModel = () => {
  const { near, far } = leaves();
  near.rotateY(OPEN).translate(DOOR_X, DOOR.sill, DOOR.z + DOOR.width / 2);
  far.rotateY(-OPEN).translate(DOOR_X, DOOR.sill, DOOR.z - DOOR.width / 2);
  return {
    class: 'fixture',
    parts: [
      { name: 'front', material: 'solid', geometry: mirrored(join(outside.front(true), outside.dark(), near, far)) },
      { name: 'hall', material: 'solid', geometry: mirrored(join(outside.roof(), outside.walls())) },
    ],
  };
};

export default build;
