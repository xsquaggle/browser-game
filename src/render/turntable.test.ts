import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { getModel, modelIds } from '../models/registry.ts';
import { displays, firstLookOf } from './displays.ts';
import { AROUND, Turntable, turnedOver } from './turntable.ts';

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The direction, in the model's own space, from which the camera sees it. */
function seenFrom(turn: number, tilt: number, hanging: boolean): Vector3 {
  const place = new Matrix4().makeRotationY(radians(turn));
  if (hanging) place.multiply(new Matrix4().makeRotationZ(Math.PI));
  const [down, around] = [radians(tilt), radians(AROUND)];
  const camera = new Vector3(Math.cos(down) * Math.cos(around), Math.sin(down), Math.cos(down) * Math.sin(around));
  return camera.applyMatrix4(place.invert());
}

it('shows the same side of a model after turning it over', () => {
  for (const [turn, tilt] of [[-24, 14], [44, 14], [200, 60], [0, -20]] as const) {
    const standing = seenFrom(turn, tilt, false);
    const hanging = seenFrom(turnedOver(turn), -tilt, true);
    expect(hanging.distanceTo(standing)).toBeLessThan(1e-9);
    expect(turnedOver(turnedOver(turn))).toBe(turn);
  }
});

it('starts every model of the model room where the player can also go', () => {
  for (const id of [...modelIds(), ...Object.keys(displays)]) {
    const { tilt, hanging } = firstLookOf(id);
    expect(hanging ? -tilt : tilt, id).toBeGreaterThanOrEqual(-20);
    expect(Math.abs(tilt), id).toBeLessThanOrEqual(80);
  }
});

/** How far from the middle anything drawn is, as a share of half the picture. More than 1 is outside. */
function furthest({ stage, camera }: Turntable): number {
  const spot = new Vector3();
  const matrix = new Matrix4();
  let most = 0;
  camera.updateMatrixWorld();
  stage.content.updateMatrixWorld(true);
  stage.content.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh)) return;
    const corners = mesh.geometry.getAttribute('position');
    for (let copy = 0; copy < mesh.count; copy++) {
      mesh.getMatrixAt(copy, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let v = 0; v < corners.count; v += 5) {
        spot.fromBufferAttribute(corners, v).applyMatrix4(matrix);
        // Nobody sees what is under the floor.
        if (spot.y < -0.01) continue;
        const { x, y } = spot.project(camera);
        most = Math.max(most, Math.abs(x), Math.abs(y));
      }
    }
  });
  return most;
}

it('keeps the far shape of all scenery in the picture', () => {
  for (const id of modelIds().filter((other) => getModel(other).class === 'scenery')) {
    const table = new Turntable(id);
    for (const turn of [0, 90, 180, 270]) {
      table.pose({ turn, tilt: 10, seconds: 0, far: true }, 1.4);
      expect(furthest(table), id).toBeLessThan(1);
    }
    table.dispose();
  }
});

it('keeps everything in the model room in the picture and fills it, whichever way it is turned', () => {
  for (const id of new Set([...modelIds(), ...Object.keys(displays)])) {
    if ((displays[id] ?? getModel(id).firstLook)?.beside) continue;
    const table = new Turntable(id, {});
    const { turn, tilt, hanging } = firstLookOf(id);
    const reached = [0, 70, 200].flatMap((on) => [[tilt, 0.4], [tilt * 4, 1.7], [tilt, 3.3]].map(([from, seconds]) => {
      table.pose({ turn: turn + on, tilt: from!, seconds: seconds!, hanging }, 1.4);
      return furthest(table);
    }));
    expect(Math.max(...reached), id).toBeLessThan(1);
    expect(Math.max(...reached), id).toBeGreaterThan(0.5);
    table.dispose();
  }
});
