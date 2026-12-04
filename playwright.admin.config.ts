import { defineConfig } from '@playwright/test';

import base from './playwright.safety.config';

export default defineConfig({
  ...base,
  testMatch: 'admin-center.spec.ts',
  expect: { timeout: 15000 },
  use: { ...base.use, navigationTimeout: 120000 },
  webServer: {
    ...base.webServer,
    timeout: 180000,
    reuseExistingServer: false,
    command: 'PAYLOAD_JOBS_AUTORUN=false NODE_OPTIONS=--max-old-space-size=768 pnpm start',
  },
});
