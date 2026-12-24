import { describe, expect, it } from 'vitest';
import { findViolations } from './boundaries.ts';

describe('findViolations', () => {
  it.each([
    ['src/sim/a.ts', `import { x } from './b.ts';`],
    ['src/sim/a.ts', `import { manifest } from '../content/manifest.ts';`],
    ['src/sim/a.ts', `// Date and Math.random are banned here.\nexport const dated = 1;`],
    ['src/sim/a.ts', `/** Math.pow is not allowed. */\nexport const root = Math.sqrt(2) * Math.floor(3.5);`],
    ['src/sim/path.ts', `export const x = Math.cos(1);`],
    ['src/sim/a.test.ts', `import { it } from 'vitest'; it('x', () => { Math.random(); });`],
    ['src/render/a.ts', `import { x } from '../sim/index.ts'; import { Mesh } from 'three';`],
    ['src/render/a.ts', `import { x } from 'three/addons/controls/OrbitControls.js';`],
    ['src/app/main.ts', `await import('../dev/test-interface.ts');`],
  ])('allows %s: %s', (file, code) => {
    expect(findViolations(file, code)).toEqual([]);
  });

  it.each([
    ['a package', 'src/sim/a.ts', `import { Vector3 } from 'three';`],
    ['a type from a package', 'src/sim/a.ts', `import type { Vector3 } from 'three';`],
    ['a Node module', 'src/sim/a.ts', `import { readFileSync } from 'node:fs';`],
    ['rendering code', 'src/sim/a.ts', `import { View } from '../render/index.ts';`],
    ['a re-export of rendering code', 'src/sim/a.ts', `export * from '../render/index.ts';`],
    ['a dynamic import', 'src/sim/a.ts', `await import('../render/index.ts');`],
    ['a computed dynamic import', 'src/sim/a.ts', `const n = 'x'; await import(n);`],
    ['something outside src', 'src/sim/a.ts', `import x from '../../scripts/x.ts';`],
    ['random numbers', 'src/sim/a.ts', `export const x = Math.random();`],
    ['a power', 'src/sim/a.ts', `export const x = 1.3 ** 4;`],
    ['a cosine', 'src/sim/a.ts', `export const x = Math.cos(1);`],
    ['the wall clock', 'src/sim/a.ts', `export const x = Date.now();`],
    ['globalThis', 'src/sim/a.ts', `export const x = (globalThis as any).document;`],
    ['a switched-off type check', 'src/sim/a.ts', `// @ts-ignore\nexport const x = document;`],
    ['the inside of the simulation', 'src/render/a.ts', `import { tickState } from '../sim/rules.ts';`],
    ['three.js in the interface', 'src/interface/a.ts', `import { Mesh } from 'three';`],
    ['development code from the game', 'src/app/game.ts', `await import('../dev/test-interface.ts');`],
    ['development code, statically', 'src/app/main.ts', `import '../dev/test-interface.ts';`],
    ['an unknown folder', 'src/misc/a.ts', `export const x = 1;`],
  ])('refuses %s', (_, file, code) => {
    expect(findViolations(file, code)).toHaveLength(1);
  });
});
