import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset URLs, so the build works from any sub-path of any host.
  base: './',
  build: {
    target: 'es2024',
    // three.js alone passes the default 500 kB warning.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
