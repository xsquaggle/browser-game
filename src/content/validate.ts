import { ASSET_FIELDS, FIELD_OWNERS, KINDS } from './schema.ts';
import type { AssetField, Discipline, FieldName, ManifestEntry } from './schema.ts';

/** The asset ids that exist in the repository, by the field that names them. */
export type AssetIds = Readonly<Record<AssetField, readonly string[]>>;

export interface EmptyField {
  entry: string;
  field: FieldName;
  owner: Discipline;
}

export interface ManifestReport {
  /** Mistakes. Always wrong, whatever stage the project is at. */
  errors: string[];
  /** Unfinished work. Allowed during production, not in a release. */
  empty: EmptyField[];
  /** Assets that no entry uses. Someone made a thing the design does not have. */
  unused: { field: AssetField; id: string }[];
}

const FIELDS = Object.keys(FIELD_OWNERS) as FieldName[];
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const STAND_IN = /^\W*(todo|tbd|tba|fixme|xxx|placeholder|lorem ipsum)\b|^\s*(n\/a|\?+)\s*$/i;

export function validateManifest(
  entries: readonly ManifestEntry[],
  assets: AssetIds,
): ManifestReport {
  const report: ManifestReport = { errors: [], empty: [], unused: [] };
  const seen = new Set<string>();
  const used = new Set<string>();

  for (const [index, entry] of entries.entries()) {
    const label = entry.id || `entry ${index}`;
    if (!ID.test(entry.id)) report.errors.push(`${label}: id must be lower-case words joined by hyphens`);
    if (seen.has(entry.id)) report.errors.push(`${label}: id is used twice`);
    seen.add(entry.id);
    if (!KINDS.includes(entry.kind)) report.errors.push(`${label}: unknown kind "${entry.kind}"`);
    for (const key of Object.keys(entry)) {
      if (key !== 'id' && key !== 'kind' && !FIELDS.includes(key as FieldName)) {
        report.errors.push(`${label}: unknown field "${key}"`);
      }
    }

    for (const field of FIELDS) {
      const value: unknown = entry[field];
      if (isNotNeeded(value)) {
        if (isEmpty(value.notNeeded)) report.errors.push(`${label}: ${field}.notNeeded gives no reason`);
        continue;
      }
      if (isEmpty(value)) report.empty.push({ entry: label, field, owner: FIELD_OWNERS[field] });
    }

    for (const field of ASSET_FIELDS) {
      const value = entry[field];
      if (typeof value !== 'string' || isEmpty(value)) continue;
      used.add(`${field}/${value}`);
      if (assets[field].includes(value)) continue;
      // Every entry looks for the file named after it until somebody makes one.
      if (value === entry.id) report.empty.push({ entry: label, field, owner: FIELD_OWNERS[field] });
      else report.errors.push(`${label}: ${field} "${value}" does not exist`);
    }
  }

  for (const field of ASSET_FIELDS) {
    for (const id of assets[field]) {
      // tree-2 is a variety of tree.
      const uses = [id, id.replace(/-\d+$/, '')].some((name) => used.has(`${field}/${name}`));
      if (!uses) report.unused.push({ field, id });
    }
  }
  return report;
}

/** Null, blank, stand-in text, an empty object, or an object holding any of those. */
function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '' || STAND_IN.test(value);
  if (typeof value === 'number') return !Number.isFinite(value);
  if (Array.isArray(value)) return value.some(isEmpty);
  if (typeof value === 'object') {
    const values = Object.values(value);
    return values.length === 0 || values.some(isEmpty);
  }
  return false;
}

function isNotNeeded(value: unknown): value is { notNeeded: string } {
  return typeof value === 'object' && value !== null && 'notNeeded' in value;
}
