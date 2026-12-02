import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/lib/**/*.ts', 'src/data/**/*.ts'],
      // DOM / astro:content glue: exercised by the Playwright suite (tests/e2e), not unit tests.
      exclude: ['src/lib/*-client.ts', 'src/lib/catalog.ts', 'src/data/icons.ts', 'src/data/figures.ts'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
