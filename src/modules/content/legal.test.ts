import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ find: vi.fn() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: async () => mocks }));
vi.mock('@/modules/settings/service', () => ({ getSiteSettings: async () => ({}) }));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));

import { legalMetadata } from './legal';

beforeEach(() => mocks.find.mockReset());
describe('legal route metadata', () => {
  it.each([
    ['community-rules', '/rules'],
    ['personal-data-consent', '/legal/privacy'],
    ['terms', '/legal/terms'],
    ['cookies', '/legal/cookies'],
    ['copyright', '/legal/copyright'],
    ['age-policy', '/legal/age'],
  ] as const)('uses the %s document title and its own localized canonical', async (key, path) => {
    mocks.find.mockResolvedValue({ docs: [{ title: 'Документ', seoDescription: 'Умови участі' }] });
    const metadata = await legalMetadata(key, 'uk');
    expect(new URL(String(metadata.alternates?.canonical)).pathname).toBe(`/uk${path}`);
    expect(metadata.title).toBe('Документ');
    expect(metadata.alternates?.languages).toMatchObject({
      uk: expect.stringContaining(`/uk${path}`),
      ru: expect.stringContaining(`/ru${path}`),
    });
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'uk', fallbackLocale: false, overrideAccess: false }),
    );
  });
  it('respects explicit editorial SEO titles and returns 404 for absent documents', async () => {
    mocks.find
      .mockResolvedValueOnce({ docs: [{ title: 'Правила', seoTitle: 'Правила спільноти' }] })
      .mockResolvedValueOnce({ docs: [] });
    expect((await legalMetadata('community-rules', 'uk')).title).toBe('Правила спільноти');
    await expect(legalMetadata('personal-data-consent', 'ru')).rejects.toThrow();
  });
});
