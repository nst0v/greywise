import { defineConfig } from '@playwright/test';

import base from './playwright.admin.config';
import { env } from './src/lib/env';

export default defineConfig({
  ...base,
  testMatch: '*demo.spec.ts',
  testIgnore: [],
  testDir: './tests/e2e',
  workers: 1,
  timeout: 180000,
  webServer: {
    command:
      'NODE_ENV=production PAYLOAD_JOBS_AUTORUN=false NODE_OPTIONS=--max-old-space-size=768 pnpm start',
    url: new URL('/admin/login', env.NEXT_PUBLIC_SITE_URL).toString(),
    reuseExistingServer: false,
    timeout: 180000,
  },
});
