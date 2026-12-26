import { expect, it } from 'vitest';
import { modelIds } from '../../models/registry.ts';
import { firstLookOf, modelsOf } from '../../render/index.ts';
import { hasIcon } from '../icon.ts';
import { exhibits } from './exhibits.ts';

/** Models that nobody finds in the model room, each for a reason. Every other one has to be there. */
const LEFT_OUT: Readonly<Record<string, string>> = {
  shed: 'Stands there on a board, and ends at its own walls.',
  'splicer-parked': 'The splicer once more, when it has done its work.',
  'shears-shut': 'The shears once more, before they have done theirs.',
  'dust-sheet-shaker': 'The Shaker only ever hangs, so the crane does not bring it.',
  'fitting-hook': 'Brings a fitting, and is gone within a second.',
  'crane-carriages': 'Only in the last scene, which the room does not give away.',
  'next-shed': 'Only in the last scene, too. It is the shed in a mirror.',
};

const shown = new Set(exhibits().flatMap(({ models }) => models.flatMap((id) => [...modelsOf(id)])));

it('has a place for every finished model', () => {
  const missing = modelIds().filter((id) => !shown.has(id) && !id.startsWith('test-') && !(id in LEFT_OUT));
  expect(missing, 'Add them to src/interface/menu/exhibits.ts, or to LEFT_OUT with the reason').toEqual([]);
  expect(Object.keys(LEFT_OUT).filter((id) => shown.has(id)), 'These are in the room after all').toEqual([]);
});

it('names every piece once, says something about it and has a picture of it', () => {
  const names = exhibits().map(({ name }) => name);
  expect(new Set(names).size).toBe(names.length);
  for (const { id, description, models } of exhibits()) {
    expect(description, id).not.toBe('');
    expect(hasIcon(id), id).toBe(true);
    expect(models.length, id).toBeGreaterThan(0);
    expect(new Set(models).size, id).toBe(models.length);
  }
});

it('offers to turn over only what starts the right way up, or hangs in the game', () => {
  for (const { id, hangs, models } of exhibits()) if (!hangs) expect(models.some((model) => firstLookOf(model).hanging), id).toBe(false);
});
