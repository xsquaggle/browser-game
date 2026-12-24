/**
 * Lists the content manifest's empty fields by owner, and fails on mistakes.
 * With --release it also fails on empty fields and unused assets.
 */
import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { manifest } from '../src/content/manifest.ts';
import { validateManifest } from '../src/content/validate.ts';
import type { AssetIds } from '../src/content/validate.ts';
import { ROOT } from './lib/paths.ts';

const release = process.argv.includes('--release');

/** An asset's id is its file name, so listing files is enough and nothing is executed. */
function idsIn(folder: string, suffix: string): string[] {
  return readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith(suffix))
    .map((file) => basename(file.replaceAll('\\', '/'), suffix));
}

const found: AssetIds = {
  model: idsIn('src/models', '.model.ts'),
  animation: idsIn('src/techart/animations', '.animation.ts'),
  icon: idsIn('src/interface/icons', '.icon.ts'),
  sound: idsIn('src/audio/sounds', '.sound.ts'),
};

/** Neutral test shapes are expected to be unused until they are deleted. */
const isTestAsset = (id: string) => id.startsWith('test-');

const { errors, empty, unused } = validateManifest(manifest, found);
const orphans = unused.filter(({ id }) => release || !isTestAsset(id));

console.log(`Content manifest: ${manifest.length} entries, ${empty.length} empty fields.`);
for (const [owner, fields] of Object.entries(Object.groupBy(empty, ({ owner }) => owner))) {
  console.log(`\n${owner}:`);
  for (const { entry, field } of fields ?? []) console.log(`  ${entry}.${field}`);
}
if (orphans.length > 0) {
  console.log('\nMade but not used by any entry:');
  for (const { field, id } of orphans) console.log(`  ${field} ${id}`);
}
for (const error of errors) console.error(`\nERROR ${error}`);

const failed = errors.length > 0 || (release && (empty.length > 0 || orphans.length > 0));
if (release && manifest.length === 0) console.error('\nERROR a release needs entries');
process.exitCode = failed || (release && manifest.length === 0) ? 1 : 0;
