import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { firstLookOf, modelIds } from '../models/registry.ts';
import { AROUND, turnedOver } from './turntable.ts';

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
  for (const id of modelIds()) {
    const { tilt, hanging } = firstLookOf(id);
    expect(hanging ? -tilt : tilt, id).toBeGreaterThanOrEqual(-20);
    expect(Math.abs(tilt), id).toBeLessThanOrEqual(80);
  }
});
