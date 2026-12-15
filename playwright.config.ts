import { defineConfig, devices } from '@playwright/test';

import { env } from './src/lib/env';

export default defineConfig({
  testDir: './tests/e2e',
  testIgnore: '**/*demo.spec.ts',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: env.NEXT_PUBLIC_SITE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobile-chromium', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'pnpm start',
    url: new URL('/api/health', env.NEXT_PUBLIC_SITE_URL).toString(),
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
