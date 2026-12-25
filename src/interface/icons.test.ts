import { expect, it } from 'vitest';
import { manifest } from '../content/manifest.ts';
import { hasIcon } from './icon.ts';

// Tickets, labels and the arrival card draw the icon of whatever they name, and stop at one that is not there.
it('has every icon that the manifest names', () => {
  const missing = manifest.filter(({ icon }) => typeof icon === 'string' && !hasIcon(icon)).map(({ id }) => id);
  expect(missing).toEqual([]);
});
