import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/design',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report/design', open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'design-mobile', use: { viewport: { width: 390, height: 844 } } },
    { name: 'design-desktop', use: { viewport: { width: 1280, height: 900 } } },
  ],
  webServer: {
    command: 'pnpm exec next dev --hostname 127.0.0.1 --port 3000',
    url: 'http://127.0.0.1:3000/styleguide',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
