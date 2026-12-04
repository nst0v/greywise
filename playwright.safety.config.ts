import { defineConfig } from '@playwright/test';

import base from './playwright.config';
import { env } from './src/lib/env';

export default defineConfig({
  ...base,
  testMatch: 'safety-moderation.spec.ts',
  projects: [
    {
      name: 'mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: new URL('/admin/login', env.NEXT_PUBLIC_SITE_URL).toString(),
    reuseExistingServer: true,
    timeout: 120000,
  },
});
