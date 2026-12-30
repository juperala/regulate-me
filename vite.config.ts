import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // relative paths, so the build works on GitHub Pages and anywhere else
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
});
