/** Checks every source file against the import rules in lib/boundaries.ts. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { findViolations } from './lib/boundaries.ts';
import { ROOT } from './lib/paths.ts';

const files = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
  .map((file) => `src/${file.replaceAll('\\', '/')}`)
  .filter((file) => /\.[cm]?[jt]sx?$/.test(file));

const violations = files.flatMap((file) => findViolations(file, readFileSync(join(ROOT, file), 'utf8')));
for (const violation of violations) console.error(`ERROR ${violation}`);
console.log(`Folder boundaries: ${files.length} files, ${violations.length} violations.`);
process.exitCode = violations.length > 0 ? 1 : 0;
