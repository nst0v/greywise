import { defineConfig } from '@playwright/test';

import { env } from './src/lib/env';

export default defineConfig({
  testDir: './tests/polish',
  snapshotDir: './.local/playwright/polish',
  updateSnapshots: 'none',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 900_000,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report/polish', open: 'never' }]],
  use: {
    baseURL: env.NEXT_PUBLIC_SITE_URL,
    reducedMotion: 'reduce',
    timezoneId: 'UTC',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: (['light', 'dark'] as const).flatMap((colorScheme) =>
    [390, 1280].map((width) => ({
      name: `${colorScheme}-${width}`,
      use: { browserName: 'chromium' as const, colorScheme, viewport: { width, height: 844 } },
    })),
  ),
  webServer: {
    command: 'PAYLOAD_JOBS_AUTORUN=false NODE_OPTIONS=--max-old-space-size=768 pnpm start',
    url: new URL('/api/health', env.NEXT_PUBLIC_SITE_URL).toString(),
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
