/** What stands in the model room, and in which order. */
import { manifest } from '../../content/manifest.ts';
import { getModel, hasModel, varietiesOf } from '../../models/registry.ts';

export interface Exhibit {
  id: string;
  /** Model files: the thing itself and its varieties. */
  models: string[];
  name: string;
  description: string;
  /** Whether it can be switched off. */
  machine: boolean;
  /** Whether it has a peg drum. Time goes on when it is switched off, and only the machine rests. */
  drum: boolean;
  /** Whether it is ever seen hanging in the game. A locomotive or a door upside down would look like a mistake. */
  hangs: boolean;
  /** See OnShow in src/render/turntable.ts. */
  working?: number;
}

/** Entries that show the model of another entry once more. */
const TWICE = ['splice'];
/** What hangs in the game, next to machines, fittings and all that stands on the land. The nets stay upright under it. */
const HANGS = ['mountain-strip', 'station'];

/** Every entry of the manifest that has a model, machines first, as the manifest lists them. */
export function exhibits(): Exhibit[] {
  return manifest
    .flatMap(({ id, kind, name, description, model }): Exhibit[] => {
      if (typeof model !== 'string' || !hasModel(model) || typeof name !== 'string' || TWICE.includes(id)) return [];
      return [{
        id,
        models: varietiesOf(model),
        name,
        description: typeof description === 'string' ? description : '',
        machine: kind === 'machine',
        drum: getModel(model).class === 'machine',
        hangs: kind === 'resource' || kind === 'fitting' || getModel(model).class === 'machine' || HANGS.includes(id),
        // The regulator was the crank in the first minute, and is the same model.
        ...(id === 'crank' && { working: 0 }),
      }];
    })
    .sort((a, b) => Number(b.machine) - Number(a.machine));
}
