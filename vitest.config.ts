import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

import { env } from './src/lib/env';

export default defineConfig({
  define: {
    GREYWIESE_SITE_ORIGIN: JSON.stringify(new URL(env.NEXT_PUBLIC_SITE_URL).origin),
    GREYWIESE_STORAGE_ORIGIN: JSON.stringify(new URL(env.S3_ENDPOINT).origin),
    GREYWIESE_DEVELOPMENT: 'false',
    GREYWIESE_NODE_RUNTIME: 'true',
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@payload-config': fileURLToPath(new URL('./src/payload.config.ts', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/helpers/server-only.ts', import.meta.url)),
    },
  },
  esbuild: { jsx: 'automatic' },
  test: {
    maxWorkers: 1,
    environment: 'node',
    setupFiles: ['./tests/helpers/setup.ts'],
    server: { deps: { inline: ['next-intl'] } },
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'tests/fixtures/**'],
    coverage: {
      provider: 'v8',
      include: ['src/modules/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/types.ts'],
      reporter: ['text', 'lcov', 'json-summary'],
      reportOnFailure: true,
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
