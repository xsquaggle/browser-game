import { expect, it } from 'vitest';
import { manifest } from '../content/manifest.ts';
import { hasIcon } from './icon.ts';

// A label draws the icon of every part that its machine can carry, and stops at one that is not there.
it('has an icon for every fitting', () => {
  const fittings = manifest.filter(({ kind }) => kind === 'fitting').map(({ id }) => id);
  expect(fittings.length).toBeGreaterThan(0);
  expect(fittings.filter((id) => !hasIcon(id))).toEqual([]);
});
