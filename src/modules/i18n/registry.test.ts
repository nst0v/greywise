import { describe, expect, it } from 'vitest';

import { adminLabels, getAdminMessages } from '@/i18n/admin';
import { getCommonMessages } from '@/i18n/common';
import { defaultLocale, locales } from '@/i18n/config';
import { adminMessages, commonMessages } from '@/i18n/generated-catalogs';
import { payloadLanguages } from '@/i18n/generated-payload-languages';
import { getCatalog } from '@/i18n/messages';

import { localeRegistrySources } from './registry';

import type { Locale } from '@/i18n/config';

function verifyLocale(locale: Locale) {
  expect(getCommonMessages(locale)).toBe(commonMessages[locale]);
  expect(getAdminMessages(locale)).toBe(adminMessages[locale]);
  expect(adminLabels((messages) => messages.pages.title)[locale]).toBe(
    adminMessages[locale].pages.title,
  );
  expect(payloadLanguages[locale].translations).toBeDefined();
}

describe('config-driven synchronous catalogs', () => {
  it.each(locales)(
    'retains existing editorial language copy alongside the %s content namespace',
    async (locale) => {
      const catalog = await getCatalog(locale, ['content']);
      expect(catalog.content.originalLanguage).toBe(
        getCommonMessages(locale).content.originalLanguage,
      );
      expect(catalog.content.sections.courses).toBeTruthy();
    },
  );
  it('includes every configured locale in standalone boundaries, labels and Payload UI', () => {
    expect(Object.keys(commonMessages)).toEqual(locales);
    expect(Object.keys(adminMessages)).toEqual(locales);
    expect(Object.keys(payloadLanguages)).toEqual(locales);
    for (const locale of locales) verifyLocale(locale);
  });

  it('uses the default for invalid or missing locale values', () => {
    expect(getCommonMessages(undefined)).toBe(commonMessages[defaultLocale]);
    expect(getAdminMessages('unknown')).toBe(adminMessages[defaultLocale]);
    expect(getAdminMessages(null)).toBe(adminMessages[defaultLocale]);
  });

  it('emits third-locale imports and mapping solely from the configuration list', () => {
    const generated = localeRegistrySources(['ru', 'uk', 'en']);
    expect(generated.catalogs).toContain("'../../messages/en/common.json'");
    expect(generated.catalogs).toContain("'../../messages/en/admin-lite.json'");
    expect(generated.catalogs).toContain("'en': common2");
    expect(generated.catalogs).toContain("'en': admin2");
    expect(generated.payload).toContain(
      "import { en as language2 } from '@payloadcms/translations/languages/en'",
    );
    expect(generated.payload).toContain("'en': language2");
  });

  it('rejects unsafe locale codes before producing import paths', () => {
    expect(() => localeRegistrySources([])).toThrow();
    expect(() => localeRegistrySources(['../en'])).toThrow();
  });
});
