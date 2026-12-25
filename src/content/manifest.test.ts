import { expect, it } from 'vitest';
import { assetOf, manifest } from './manifest.ts';

const press = { notNeeded: 'It is only heard.' };
const scenes = { notNeeded: 'It is what the land shows.' };

it('gives an entry the file named after it, unless an exception says otherwise', () => {
  const exceptions = { crank: 'regulator', 'scene-wood': press, 'scene-*': scenes };
  expect(assetOf(exceptions, 'planter')).toBe('planter');
  expect(assetOf(exceptions, 'crank')).toBe('regulator');
  expect(assetOf(exceptions, 'scene-farm')).toBe(scenes);
  expect(assetOf(exceptions, 'scene-wood')).toBe(press);
});

it('puts the work of every discipline into one list', () => {
  expect(manifest.find(({ id }) => id === 'grass')).toMatchObject({
    kind: 'resource', name: 'Grass', design: { layer: 'ground' }, model: 'grass', sound: { notNeeded: expect.any(String) },
  });
});
