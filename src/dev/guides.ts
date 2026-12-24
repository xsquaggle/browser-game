import {
  Box3, Box3Helper, BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Path, Shape, ShapeGeometry, Vector3,
} from 'three';
import { CARRIAGE } from '../render/works.ts';
import type { Works } from '../render/works.ts';

/**
 * Outlines of what the camera has to respect: the carriage with its windows, and the boxes it
 * keeps out of. To check camera moves with, before or without the real models.
 */
export function createGuides({ carriage, solids, bounds }: Works): Group {
  const guides = new Group();
  const wall = new MeshBasicMaterial({ color: '#8d3b35', side: DoubleSide });
  const { length, width, eaves, floor, window: glass } = CARRIAGE;
  const middle = new Vector3((carriage.min.x + carriage.max.x) / 2, carriage.min.y, CARRIAGE.z);

  const side = new Shape();
  side.moveTo(-length / 2, 0).lineTo(length / 2, 0).lineTo(length / 2, eaves - floor).lineTo(-length / 2, eaves - floor);
  for (let i = -2; i <= 2; i++) {
    const [x, y] = [i * glass.apart, glass.height];
    const hole = new Path();
    hole.moveTo(x - glass.width / 2, y - glass.tall / 2).lineTo(x + glass.width / 2, y - glass.tall / 2);
    hole.lineTo(x + glass.width / 2, y + glass.tall / 2).lineTo(x - glass.width / 2, y + glass.tall / 2);
    side.holes.push(hole);
  }
  for (const z of [-width / 2, width / 2]) {
    const mesh = new Mesh(new ShapeGeometry(side), wall);
    mesh.position.copy(middle).z += z;
    guides.add(mesh);
  }
  for (const y of [0, eaves - floor]) {
    const slab = new Mesh(new BoxGeometry(length, 0.05, width), wall);
    slab.position.copy(middle).y += y;
    guides.add(slab);
  }
  for (const [box, color] of [...solids.map((solid) => [solid, '#e0b23c'] as const), [bounds, '#3c7be0'] as const]) {
    const corners = new Box3(new Vector3().copy(box.min as Vector3), new Vector3().copy(box.max as Vector3));
    guides.add(new Box3Helper(corners, color));
  }
  return guides;
}
