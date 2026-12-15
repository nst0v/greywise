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

test('social badges and profile visibility follow edits across reloads and locales', async ({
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
  const birthDate = '1996-02-29';
  const main = page.getByRole('main');
  const edit = (name: string) => main.locator(`button[data-social-edit="${name}"]`);
  const preview = (name: string) => main.locator(`form img[data-social="${name}"]`);
  const profileMedals = main.locator(
    'section[aria-labelledby="profile-socials"] img[src*="/icons/awards/"]',
  );
  const instagramInput = main.locator('input[name="instagram"]');
  const telegramInput = main.locator('input[name="telegramHandle"]');
  const birthdayInput = main.locator('input[name="birthDate"]');
  const visibility = (name: string) => main.locator(`input[type="checkbox"][name="${name}"]`);
  const showInstagram = visibility('showInstagram');
  const showTelegram = visibility('showTelegramHandle');
  const showBirthday = visibility('showBirthDate');
  const showGender = visibility('showGender');
  const checkboxes = [showInstagram, showTelegram, showBirthday, showGender];
  async function openTab(tab: 'profile' | 'privacy') {
    const back = main.getByRole('button', { name: ru.backSettings, exact: true });
    if (await back.isVisible()) await back.click();
    await main.locator(`button[data-tab="${tab}"]`).click();
    await expect(page).toHaveURL(`/ru/account?tab=${tab}`);
  }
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
      data: { telegramHandle: telegram, visibility: { showTelegramHandle: true } },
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
    for (const checkbox of checkboxes) {
      await expect(checkbox).toBeVisible();
      await expect(checkbox).toHaveAccessibleName(/\S/u);
      await expect(checkbox).toBeDisabled();
      await expect(checkbox).not.toBeChecked();
    }
    await instagramInput.fill('@' + instagram);
    await expect(showInstagram).toBeEnabled();
    await expect(showTelegram).toBeDisabled();
    await expectBadge(preview('instagram'), true);
    await expectBadge(preview('telegramHandle'), false);
    await expect(profileMedals).toHaveCount(0);
    await telegramInput.fill(telegram);
    await expectBadge(preview('telegramHandle'), true);
    await birthdayInput.fill(birthDate);
    await main.getByRole('combobox', { name: ru.gender }).click();
    await page.getByRole('option', { name: ru.genderFemale }).click();
    for (const checkbox of checkboxes) {
      await expect(checkbox).toBeEnabled();
      await expect(checkbox).not.toBeChecked();
    }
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
    await expect(birthdayInput).toHaveValue(birthDate);
    await expect(birthdayInput).not.toBeEditable();
    for (const checkbox of checkboxes) await expect(checkbox).not.toBeChecked();
    const settings = await page.request.get('/api/account/settings', { headers });
    expect(settings.status()).toBe(200);
    expect(await settings.json()).toMatchObject({
      user: {
        instagram,
        telegramHandle: telegram,
        birthDate,
        gender: 'female',
        visibility: {
          showInstagram: false,
          showTelegramHandle: false,
          showBirthDate: false,
          showGender: false,
        },
      },
      providers: { telegram: false },
    });

    const nickname = await main.locator('input[name="nickname"]').inputValue();
    const profilePath = (locale: string) => `/${locale}/fans/${encodeURIComponent(nickname)}`;
    if (isEnabled('fans')) {
      const guest = await browser.newPage({
        baseURL: site.origin,
        viewport: page.viewportSize(),
        timezoneId: 'America/Los_Angeles',
      });
      const profile = guest.getByRole('main');
      const locales = [
        { locale: 'ru', copy: ru, safety: safetyRu, forum: forumRu, birthday: '29 февраля' },
        { locale: 'uk', copy: uk, safety: safetyUk, forum: forumUk, birthday: '29 лютого' },
      ];
      try {
        for (const { locale, copy, safety, forum, birthday } of locales) {
          const response = await guest.goto(profilePath(locale));
          expect(response?.status()).toBe(200);
          const html = await response?.text();
          expect(html).toContain(nickname);
          expect(html).not.toContain(instagram);
          expect(html).not.toContain(telegram);
          expect(html).not.toContain(birthDate);
          await expect(profile).not.toContainText(birthday);
          await expect(profile).not.toContainText(copy.genderFemale);
          await profile.getByRole('button', { name: safety.report }).click();
          const report = guest.getByRole('dialog', { name: safety.report });
          await report.getByRole('button', { name: forum.close, exact: true }).click();
          await expect(report).toBeHidden();
        }
        // Saving the privacy tab must neither publish nor discard the profile draft.
        for (const checkbox of checkboxes) await checkbox.check();
        await openTab('privacy');
        const open = main.getByRole('switch', { name: ru.publicProfile, exact: true });
        await open.uncheck();
        await save(ru);
        expect((await request.get(profilePath('ru'))).status()).toBe(404);
        await open.check();
        await save(ru);
        await guest.goto(profilePath('ru'));
        await expect(profile.getByRole('heading', { level: 1 })).toHaveText(nickname);
        await expect(profile).not.toContainText(instagram);
        await expect(profile).not.toContainText(telegram);
        await expect(profile).not.toContainText(ru.genderFemale);
        await expect(profile).not.toContainText('29 февраля');
        await openTab('profile');
        for (const checkbox of checkboxes) await expect(checkbox).toBeChecked();
        await save(ru);
        await page.reload();
        for (const checkbox of checkboxes) await expect(checkbox).toBeChecked();
        for (const { locale, copy, birthday } of locales) {
          const response = await guest.goto(profilePath(locale));
          expect(response?.status()).toBe(200);
          expect(await response?.text()).not.toContain(birthDate);
          const date = profile.getByText(birthday);
          await expect(date).toBeVisible();
          await expect(date).not.toContainText(/\d{4}/u);
          await expect(profile.getByText(copy.genderFemale)).toBeVisible();
          for (const [handle, href] of [
            [instagram, `https://www.instagram.com/${instagram}/`],
            [telegram, `https://t.me/${telegram}`],
          ] as const) {
            const link = profile.getByRole('link').filter({ hasText: '@' + handle });
            await expect(link).toBeVisible();
            await expect(link).toHaveAttribute('href', href);
          }
        }
        await showInstagram.uncheck();
        await showGender.uncheck();
        await save(ru);
        await guest.goto(profilePath('ru'));
        await expect(profile).not.toContainText(instagram);
        await expect(profile).not.toContainText(ru.genderFemale);
        await expect(profile).toContainText(telegram);
        await expect(profile).toContainText('29 февраля');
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
      await expect(showInstagram).not.toBeChecked();
      await expect(showGender).not.toBeChecked();
      await expect(showTelegram).toBeChecked();
      await expect(showBirthday).toBeChecked();
      await showBirthday.uncheck();
      for (const { title } of socialBadges)
        await expect(
          main.getByRole('region', { name: uk.mySocials }).getByText(title[1], { exact: true }),
        ).toBeVisible();
    }
    await telegramInput.clear();
    await expect(showTelegram).toBeDisabled();
    await expect(showTelegram).not.toBeChecked();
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
    for (const checkbox of checkboxes) await expect(checkbox).not.toBeChecked();
    if (isEnabled('fans')) {
      const response = await request.get(profilePath('uk'));
      expect(response.status()).toBe(200);
      const html = await response.text();
      expect(html).not.toContain(instagram);
      expect(html).not.toContain(telegram);
      expect(html).not.toContain('29 лютого');
      expect(html).not.toContain(birthDate);
    }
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
