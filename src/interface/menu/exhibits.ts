/** What stands in the model room, and in which order. */
import { manifest } from '../../content/manifest.ts';
import type { ManifestEntry } from '../../content/schema.ts';
import { getModel, hasModel, varietiesOf } from '../../models/registry.ts';
import { cranes } from '../../render/index.ts';
import { passengerPlaques, plaques, shelves, sleeperPlaques } from '../../words/index.ts';

type Shelf = keyof typeof shelves;

export interface Exhibit {
  id: string;
  /** The heading that it stands under. */
  shelf: Shelf;
  /** What the arrows go through: models, or what src/render/displays.ts puts together from several. */
  models: readonly string[];
  name: string;
  description: string;
  /** Says something else of some of its models. */
  lines?: Readonly<Record<string, string>>;
  /** Whether it is ever seen hanging in the game. A locomotive or a door upside down would look like a mistake. */
  hangs: boolean;
  /** Whether time goes on when it is switched off. A machine rests while the land goes by, and passengers fall asleep. All else stops. */
  rests: boolean;
  /** See OnShow in src/render/turntable.ts. */
  working?: number;
}

/** The headings from the top. A new player looks at the first two, so whoever has a hat comes early. */
const ORDER: readonly Shelf[] = ['works', 'onBoard', 'inTheShed', 'drive', 'land'];
/** Entries that show the model of another entry once more. */
const TWICE: readonly string[] = ['splice'];
/** What hangs in the game, next to machines, fittings and all that stands on the land. The nets stay upright under it. */
const HANGS: readonly string[] = ['mountain-strip', 'station', 'torn', 'night-carriage'];
/** What has no entry in the manifest, and so has its words in `plaques`, and where it stands: before all others under its heading. */
const EXTRA: Readonly<Record<keyof typeof plaques, Shelf>> = {
  passengers: 'onBoard', conductor: 'onBoard',
  crane: 'inTheShed', shed: 'inTheShed', sky: 'inTheShed', pit: 'inTheShed',
  drive: 'drive', governor: 'drive', organ: 'drive',
  torn: 'land',
};
/** Entries of the manifest that are neither machines, fittings nor land, in the order in which one gets on. All others stand in the shed. */
const ON_BOARD: readonly string[] = ['locomotive', 'carriage', 'night-carriage', 'crank', 'regulator', 'clack-wheel'];
const ON_LAND: readonly string[] = ['mountain-strip', 'station'];

/** What stands behind the arrows, if it is not just the model and its varieties. */
const MODELS: Readonly<Record<string, readonly string[]>> = {
  passengers: ['passengers', ...Object.keys(passengerPlaques)],
  conductor: ['till'],
  crane: cranes,
  shed: ['shed', 'shed-outside'],
  sky: ['sky-cloth'],
  drive: ['corner', 'line-shaft'],
  torn: ['torn-house', 'torn-tree', 'torn-sheep'],
  carriage: ['carriage', 'carriages', 'carriage-truck', 'coupling'],
  'night-carriage': ['night-carriage', ...Object.keys(sleeperPlaques)],
  'great-wheel': ['wheel-stand', 'wheel-small'],
  splicer: ['splicer', 'draw-bar'],
  nets: ['net', 'hoist', 'net-mountain'],
  shears: ['shears', 'shears at rest'],
  'mountain-strip': ['mountain-strip', 'mountain-frame'],
};

const shelfOf = ({ id, kind, model }: ManifestEntry): Shelf => {
  if (kind === 'fitting' || (typeof model === 'string' && getModel(model).class === 'machine')) return 'works';
  if (kind === 'resource' || ON_LAND.includes(id)) return 'land';
  return ON_BOARD.includes(id) ? 'onBoard' : 'inTheShed';
};

/** Everything that the room shows, heading by heading. Entries of the manifest come in its order, so a new one needs nothing here. */
export function exhibits(): Exhibit[] {
  const extra = Object.entries(plaques).map(([id, { name, line }]): Exhibit => ({
    id, name, description: line, shelf: EXTRA[id as keyof typeof plaques], models: MODELS[id] ?? [id], hangs: HANGS.includes(id), rests: id === 'passengers',
    ...(id === 'passengers' && { lines: passengerPlaques }),
  }));
  const listed = manifest.flatMap((entry): Exhibit[] => {
    const { id, kind, name, description, model } = entry;
    if (typeof model !== 'string' || !hasModel(model) || typeof name !== 'string' || TWICE.includes(id)) return [];
    return [{
      id, name, description: typeof description === 'string' ? description : '', shelf: shelfOf(entry),
      models: MODELS[id] ?? varietiesOf(model),
      hangs: kind === 'resource' || kind === 'fitting' || getModel(model).class === 'machine' || HANGS.includes(id),
      rests: getModel(model).class === 'machine' || id === 'carriage' || id === 'night-carriage',
      // The regulator was the crank in the first minute, and is the same model.
      ...(id === 'crank' && { working: 0 }),
      ...(id === 'night-carriage' && { lines: sleeperPlaques }),
    }];
  });
  const rank = ({ id }: Exhibit) => ON_BOARD.indexOf(id);
  return ORDER.flatMap((shelf) => [...extra, ...listed].filter((exhibit) => exhibit.shelf === shelf).sort((a, b) => rank(a) - rank(b)));
}
