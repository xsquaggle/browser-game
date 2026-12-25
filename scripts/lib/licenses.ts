import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { ROOT } from './paths.ts';

/** Everything by others that ends up in the build. Both licenses ask to be passed on with it. */
const SHIPPED = [
  { name: 'three.js', file: 'three/LICENSE' },
  { name: 'Jost', file: '@fontsource-variable/jost/LICENSE' },
];

/** Puts licenses.txt beside the built game. */
export function licenses(): Plugin {
  return {
    name: 'licenses',
    apply: 'build',
    async generateBundle() {
      const texts = await Promise.all(
        SHIPPED.map(async ({ name, file }) => `${name}\n\n${(await readFile(join(ROOT, 'node_modules', file), 'utf8')).trim()}\n`));
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: texts.join(`\n${'-'.repeat(80)}\n\n`) });
    },
  };
}
