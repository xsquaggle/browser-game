import { describe, expect, it } from 'vitest';
import type { ManifestEntry } from './schema.ts';
import { validateManifest } from './validate.ts';
import type { AssetIds } from './validate.ts';

const assets: AssetIds = { model: ['press'], animation: ['press'], icon: ['press'], sound: ['press'] };

const finished: ManifestEntry = {
  id: 'press',
  kind: 'machine',
  name: 'Press',
  description: 'Presses things.',
  design: { cost: 10, makes: ['plate'] },
  introducedBy: 'Offered once the player has ten plates.',
  model: 'press',
  animation: 'press',
  icon: 'press',
  sound: 'press',
};

describe('validateManifest', () => {
  it('passes a finished entry', () => {
    expect(validateManifest([finished], assets)).toEqual({ errors: [], empty: [], unused: [] });
  });

  it('names the owner of every empty field', () => {
    const { empty } = validateManifest([{ ...finished, name: null, sound: null, design: null }], assets);
    expect(empty).toEqual([
      { entry: 'press', field: 'name', owner: 'World and writing' },
      { entry: 'press', field: 'design', owner: 'Game design' },
      { entry: 'press', field: 'sound', owner: 'Audio' },
    ]);
  });

  it.each(['', '  ', 'TODO', 'tbd: name', '???', 'Placeholder text'])('counts %j as empty', (name) => {
    expect(validateManifest([{ ...finished, name }], assets).empty).toHaveLength(1);
  });

  it.each(['Tobacco press', 'Nonesuch', 'Nail maker', 'Todorov'])('accepts %j as a name', (name) => {
    expect(validateManifest([{ ...finished, name }], assets).empty).toEqual([]);
  });

  it('counts design numbers with a hole in them as empty', () => {
    const design = { cost: Number.NaN };
    expect(validateManifest([{ ...finished, design }], assets).empty).toHaveLength(1);
  });

  it('accepts a field that is not needed only with a reason', () => {
    const animation = { notNeeded: 'It has no moving parts.' };
    expect(validateManifest([{ ...finished, animation }], assets).empty).toEqual([]);
    expect(validateManifest([{ ...finished, animation: { notNeeded: '' } }], assets).errors).toHaveLength(1);
  });

  it('reports mistakes', () => {
    const entries = [
      finished,
      finished,
      { ...finished, id: 'Bad Id' },
      { ...finished, id: 'ghost', model: 'missing' },
      { ...finished, id: 'odd', colour: 'red' },
      { ...finished, id: 'strange', kind: 'wizard' as 'machine' },
    ];
    expect(validateManifest(entries, assets).errors).toEqual([
      'press: id is used twice',
      'Bad Id: id must be lower-case words joined by hyphens',
      'ghost: model "missing" does not exist',
      'odd: unknown field "colour"',
      'strange: unknown kind "wizard"',
    ]);
  });

  it('counts a file that nobody has made yet as empty', () => {
    const { errors, empty } = validateManifest([finished], { ...assets, icon: [] });
    expect(errors).toEqual([]);
    expect(empty).toEqual([{ entry: 'press', field: 'icon', owner: 'Interface' }]);
  });

  it('reports assets that nothing uses', () => {
    const { unused } = validateManifest([finished], { ...assets, model: ['press', 'press-2', 'orphan'] });
    expect(unused).toEqual([{ field: 'model', id: 'orphan' }]);
  });
});
