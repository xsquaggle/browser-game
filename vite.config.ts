import { defineConfig } from 'vitest/config';
import { licenses } from './scripts/lib/licenses.ts';

export default defineConfig({
  // Relative asset URLs, so the build works from any sub-path of any host.
  base: './',
  plugins: [licenses()],
  build: {
    target: 'es2024',
    // three.js alone passes the default 500 kB warning.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    // Some tests build every model of the game, which takes three seconds on GitHub and twice that on a busy day.
    testTimeout: 20_000,
  },
});
