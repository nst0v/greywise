import { defineConfig } from '@playwright/test';

import base from './playwright.admin.config';

export default defineConfig({ ...base, testMatch: 'text-check.spec.ts' });
