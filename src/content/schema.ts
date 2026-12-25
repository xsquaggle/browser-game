/**
 * The form every entry in the content manifest takes. Each field belongs to one
 * discipline (see FIELD_OWNERS). A text or number that is null is not done yet.
 */

/** An upgrade changes the whole works, and a fitting the one machine that carries it. */
export const KINDS = ['resource', 'machine', 'upgrade', 'fitting', 'unlock'] as const;
export type Kind = (typeof KINDS)[number];

export type Discipline =
  | 'Game design'
  | 'World and writing'
  | 'Modeling'
  | 'Technical art'
  | 'Interface'
  | 'Audio';

/**
 * null: unfinished work for the field's owner.
 * { notNeeded }: the entry deliberately goes without, and this says why.
 */
export type Field<T> = T | null | { notNeeded: string };

export type DesignValue = string | number | boolean | readonly DesignValue[] | DesignNumbers;
export interface DesignNumbers {
  readonly [key: string]: DesignValue;
}

export interface ManifestEntry {
  /** Lower-case words joined by hyphens. Never changes once a save can contain it. */
  id: string;
  kind: Kind;

  /** Display name, as the player reads it. */
  name: Field<string>;
  description: Field<string>;

  /** Costs, rates, recipes. The designer narrows this type once the rules are set. */
  design: Field<DesignNumbers>;
  /** The moment that introduces this to the player, in one sentence. */
  introducedBy: Field<string>;

  /**
   * File names without their endings: `.model.ts` in src/models, `.animation.ts` in
   * src/techart/animations, `.icon.ts` in src/interface/icons, `.sound.ts` in src/audio/sounds.
   * **The file may not exist yet**, so ask hasModel() or its like before you use one.
   */
  model: Field<string>;
  animation: Field<string>;
  icon: Field<string>;
  sound: Field<string>;
}

export type FieldName = Exclude<keyof ManifestEntry, 'id' | 'kind'>;

export const FIELD_OWNERS: Readonly<Record<FieldName, Discipline>> = {
  name: 'World and writing',
  description: 'World and writing',
  design: 'Game design',
  introducedBy: 'Game design',
  model: 'Modeling',
  animation: 'Technical art',
  icon: 'Interface',
  sound: 'Audio',
};

/** Fields that name a file another discipline makes. */
export const ASSET_FIELDS = ['model', 'animation', 'icon', 'sound'] as const;
export type AssetField = (typeof ASSET_FIELDS)[number];
