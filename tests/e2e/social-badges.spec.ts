import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { badgeCatalog, socialBadges } from '@/modules/badges/catalog';
import { awardImage } from '@/modules/badges/presentation';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import awardsRu from '../../messages/ru/badges.json' with { type: 'json' };
import forumRu from '../../messages/ru/forum.json' with { type: 'json' };
import safetyRu from '../../messages/ru/safety.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };
import forumUk from '../../messages/uk/forum.json' with { type: 'json' };
import safetyUk from '../../messages/uk/safety.json' with { type: 'json' };

import type { Locator } from '@playwright/test';

function fixture(action: 'create' | 'delete', marker: string, password?: string) {
  execFileSync(
    'env',
    [
      'NODE_ENV=test',
      'PAYLOAD_JOBS_AUTORUN=false',
      process.execPath,
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/fan-map-user.ts',
      action,
      marker,
    ],
    { input: password, timeout: 60_000, stdio: 'pipe' },
  );
}

async function expectBadge(image: Locator, filled: boolean) {
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('data-filled', String(filled));
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  if (filled) await expect(image).toHaveCSS('filter', 'none');
  else await expect(image).toHaveCSS('filter', /grayscale\(1\)/u);
}

for (const [locale, index] of [
  ['ru', 0],
  ['uk', 1],
] as const) {
  test(`${locale} visitors can inspect both social medals and their descriptions`, async ({
    page,
  }) => {
    test.skip(!isEnabled('fans'), 'Requires the fan club');
    await page.goto(`/${locale}/fans/badges`);
    const main = page.getByRole('main');
    for (const { code, title, description } of socialBadges) {
      const trigger = main.getByRole('button', { name: new RegExp(title[index], 'u') });
      await expect(trigger.locator('img')).toHaveAttribute('src', awardImage(code));
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: title[index], exact: true });
      await expect(dialog).toHaveAccessibleDescription(description[index]);
      const medal = dialog.locator('img');
      await expect(medal).toHaveAttribute('src', awardImage(code, true));
      await expect
        .poll(() => medal.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBe(480);
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
    }
  });
}

test('social badges follow each private handle across edits, reloads and locales', async ({
  browser,
  page,
  request,
  isMobile,
}) => {
  const db = new URL(env.DATABASE_URI);
  const site = new URL(env.NEXT_PUBLIC_SITE_URL);
  const local = ['localhost', '127.0.0.1', '[::1]'];
  test.skip(
    !local.includes(db.hostname) ||
      !local.includes(site.hostname) ||
      !/^\/greywiese_(?:[a-z0-9_]+_test|demo_verify)$/u.test(db.pathname),
    'Requires a local site and an isolated verification database',
  );
  test.setTimeout(150_000);
  const marker = randomUUID();
  const password = randomBytes(24).toString('base64url');
  const headers = { origin: site.origin };
  const instagram = 'sample.fan_' + marker.slice(0, 8);
  const telegram = 'sample_fan_' + marker.slice(0, 8);
  const main = page.getByRole('main');
  const edit = (name: string) => main.locator(`button[data-social-edit="${name}"]`);
  const preview = (name: string) => main.locator(`form img[data-social="${name}"]`);
  const profileMedals = main.locator(
    'section[aria-labelledby="profile-socials"] img[src*="/icons/awards/"]',
  );
  const instagramInput = main.locator('input[name="instagram"]');
  const telegramInput = main.locator('input[name="telegramHandle"]');
  async function save(copy: Pick<typeof ru, 'save' | 'saved'>) {
    const [response] = await Promise.all([
      page.waitForResponse('**/api/account/profile'),
      main.getByRole('button', { name: copy.save, exact: true }).click(),
    ]);
    expect(response.status()).toBe(200);
    await expect(main.getByRole('status').filter({ hasText: copy.saved })).toBeVisible();
  }
  fixture('create', marker, password);
  try {
    const login = await page.request.post('/api/auth/login', {
      headers,
      data: { email: `fan-map-${marker}@journeys.invalid`, password, locale: 'ru' },
    });
    expect(login.status()).toBe(200);
    const guestEdit = await request.post('/api/account/profile', {
      headers,
      data: { telegramHandle: telegram },
    });
    expect(guestEdit.status()).toBe(401);
    const publish = await page.request.post('/api/account/profile', {
      headers,
      data: {
        privacy: { publicProfile: true, showBadges: false, showUploads: false, showCity: false },
      },
    });
    expect(publish.status()).toBe(200);
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
    if (isMobile) await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/ru/account');
    for (const name of ['instagram', 'telegramHandle']) {
      const button = edit(name);
      await expect(button).toHaveAccessibleName(/\S/u);
      await expectBadge(button.locator('img'), false);
      const box = await button.boundingBox();
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
    await edit('instagram').press('Enter');
    await expect(page).toHaveURL('/ru/account?tab=profile');
    await expect(instagramInput).toBeFocused();
    await instagramInput.fill('@' + instagram);
    await expectBadge(preview('instagram'), true);
    await expectBadge(preview('telegramHandle'), false);
    await expect(profileMedals).toHaveCount(0);
    await telegramInput.fill(telegram);
    await expectBadge(preview('telegramHandle'), true);
    await save(ru);
    if (isEnabled('fans')) {
      const toast = page.getByTestId('badge-unlock');
      const remaining = new Set<string>(socialBadges.map(({ title }) => title[0]));
      // On a fresh database the fixture can also be one of the first 100 members.
      let earlyMember = badgeCatalog.find(({ code }) => code === 'early-100');
      while (remaining.size) {
        await expect(toast).toBeVisible();
        const title = await toast.locator('strong').innerText();
        const award = badgeCatalog.find((item) => item.title[0] === title);
        if (!award) throw new Error(`Unexpected award: ${title}`);
        if (award === earlyMember) earlyMember = undefined;
        else expect(remaining.delete(title), `Unexpected or repeated award: ${title}`).toBe(true);
        await expect(toast.locator('img')).toHaveAttribute('src', awardImage(award.code));
        await toast.getByRole('button', { name: awardsRu.close, exact: true }).click();
        await expect(toast.filter({ hasText: title })).toBeHidden();
      }
    }
    await page.reload();
    await expect(instagramInput).toHaveValue(instagram);
    await expect(telegramInput).toHaveValue(telegram);
    const settings = await page.request.get('/api/account/settings', { headers });
    expect(settings.status()).toBe(200);
    expect(await settings.json()).toMatchObject({
      user: { instagram, telegramHandle: telegram },
      providers: { telegram: false },
    });

    if (isEnabled('fans')) {
      const nickname = await main.locator('input[name="nickname"]').inputValue();
      const guest = await browser.newPage({ baseURL: site.origin, viewport: page.viewportSize() });
      try {
        for (const [locale, safety, forum] of [
          ['ru', safetyRu, forumRu],
          ['uk', safetyUk, forumUk],
        ] as const) {
          const response = await guest.goto(`/${locale}/fans/${encodeURIComponent(nickname)}`);
          expect(response?.status()).toBe(200);
          const html = await response?.text();
          expect(html).toContain(nickname);
          expect(html).not.toContain(instagram);
          expect(html).not.toContain(telegram);
          await guest.getByRole('main').getByRole('button', { name: safety.report }).click();
          const report = guest.getByRole('dialog', { name: safety.report });
          await report.getByRole('button', { name: forum.close, exact: true }).click();
          await expect(report).toBeHidden();
        }
      } finally {
        await guest.close();
      }
    }

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.goto('/uk/account');
    await expectBadge(edit('instagram').locator('img'), true);
    await expectBadge(edit('telegramHandle').locator('img'), true);
    await edit('telegramHandle').click();
    await expect(page).toHaveURL('/uk/account?tab=profile');
    await expect(telegramInput).toBeFocused();
    if (isEnabled('fans')) {
      for (const { title } of socialBadges)
        await expect(
          main.getByRole('region', { name: uk.mySocials }).getByText(title[1], { exact: true }),
        ).toBeVisible();
    }
    await telegramInput.clear();
    if (isEnabled('fans')) await expect(profileMedals).toHaveCount(1);
    await expectBadge(preview('telegramHandle'), false);
    await expectBadge(preview('instagram'), true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await save(uk);
    await page.reload();
    await expect(telegramInput).toHaveValue('');
    await expect(instagramInput).toHaveValue(instagram);
    await instagramInput.clear();
    await expect(profileMedals).toHaveCount(0);
    await expectBadge(preview('instagram'), false);
    await save(uk);
    await page.goto('/uk/account');
    await expectBadge(edit('instagram').locator('img'), false);
    await expectBadge(edit('telegramHandle').locator('img'), false);
    if (isEnabled('fans')) {
      await page.goto('/uk/account?tab=badges');
      for (const award of socialBadges) {
        const earned = main.getByRole('checkbox', { name: award.title[1], exact: true });
        await expect(earned).toBeEnabled();
        await expect(earned).not.toBeChecked();
      }
      await expect(page.getByTestId('badge-unlock')).toHaveCount(0);
    }
  } finally {
    fixture('delete', marker);
  }
});
