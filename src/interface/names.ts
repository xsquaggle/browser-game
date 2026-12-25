import { manifest } from '../content/manifest.ts';
import { fill, labels } from '../words/index.ts';

const names = new Map(manifest.map(({ id, name }) => [id, typeof name === 'string' && name !== '' ? name : id]));

/** What a thing in the manifest is called. */
export function nameOf(id: string): string {
  return names.get(id) ?? id;
}

/** Where a machine stands, such as "Bay 3, ceiling". */
export function bayName({ strip, run, bay }: { strip: string; run: string; bay: number }): string {
  const runs: Readonly<Record<string, string>> = strip === 'far' ? labels.runs.far : labels.runs.near;
  return fill(labels.machineLabel.bay, { n: bay + 1, run: runs[run] ?? run });
}
