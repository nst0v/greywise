import { readFile } from 'node:fs/promises';

import { expect, it } from 'vitest';

it('keeps presentation data explicit while default E2E discovery retains every other spec', async () => {
  const [base, demo, manifest] = await Promise.all([
    readFile('playwright.config.ts', 'utf8'),
    readFile('playwright.demo.config.ts', 'utf8'),
    readFile('package.json', 'utf8'),
  ]);
  expect(base).toContain("testDir: './tests/e2e'");
  expect(base).toContain("testIgnore: '**/demo.spec.ts'");
  expect(base).not.toMatch(/\btestMatch\s*:/u);
  expect(demo).toContain("testMatch: 'demo.spec.ts'");
  expect(demo).toMatch(/\btestIgnore:\s*\[\]/u);
  expect(manifest).toContain(
    '"test:e2e:demo": "playwright test --config playwright.demo.config.ts"',
  );
});
