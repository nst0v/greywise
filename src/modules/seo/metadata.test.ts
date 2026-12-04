import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/settings/service', () => ({ getSiteSettings: vi.fn(async () => ({})) }));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async ({ locale, namespace }: { locale: string; namespace: string }) => {
    if (namespace === 'seo') {
      const catalog = locale === 'uk' ? ukSeo : ruSeo;
      return (key: string) => {
        const [page, field] = key.split('.');
        return catalog[page as keyof typeof catalog]?.[field as 'title' | 'description'];
      };
    }
    return (key: string) =>
      ({ title: 'Portal', description: 'Description', name: 'greywiese' })[key as 'title'];
  }),
}));

import { GET as localeRobots } from '@/app/[locale]/robots.txt/route';
import { GET as sitemapIndex } from '@/app/sitemap.xml/route';
import { env } from '@/lib/env';
import { getSiteSettings } from '@/modules/settings/service';

import ruSeo from '../../../messages/ru/seo.json';
import ukSeo from '../../../messages/uk/seo.json';

import { languageAlternates, localizedMetadata, localizedUrl, pageJsonLd } from './metadata';
import { localizedRobots, robotsPolicy } from './robots';

beforeEach(() => vi.clearAllMocks());

describe('localized discovery metadata', () => {
  it('uses sibling slugs for canonical, language and default links', async () => {
    const alternates = { ru: '/pages/ryadom', uk: '/pages/poruch' };
    const metadata = await localizedMetadata({
      locale: 'uk',
      pathname: '/pages/poruch',
      alternates,
      title: 'Поруч',
      description: 'Музика єднає',
    });
    expect(metadata.alternates).toEqual({
      canonical: localizedUrl('uk', '/pages/poruch'),
      languages: {
        ru: localizedUrl('ru', '/pages/ryadom'),
        uk: localizedUrl('uk', '/pages/poruch'),
        'x-default': localizedUrl('ru', '/pages/ryadom'),
      },
    });
    expect(metadata.openGraph).toMatchObject({
      locale: 'uk_UA',
      alternateLocale: ['ru_RU'],
      title: 'Поруч',
    });
  });
  it('uses localized defaults and does not invent missing alternates', async () => {
    expect(await localizedMetadata({ locale: 'ru', pathname: '/unlisted' })).toMatchObject({
      title: 'Portal',
      description: 'Description',
    });
    expect(languageAlternates('/about')).toHaveProperty('uk', localizedUrl('uk', '/about'));
    expect(languageAlternates('/about', { ru: '/about' })).not.toHaveProperty('uk');
    expect(languageAlternates('/notatka', { uk: '/notatka' })['x-default']).toBe(
      localizedUrl('uk', '/notatka'),
    );
  });
  it('keeps artist-managed homepage title and description above the catalog fallback', async () => {
    const settings = await getSiteSettings('ru');
    vi.mocked(getSiteSettings).mockResolvedValueOnce({
      ...settings,
      siteTitle: 'Песни у окна',
      siteDescription: 'Описание, которое команда сохранила в настройках.',
    });
    expect(await localizedMetadata({ locale: 'ru', pathname: '/' })).toMatchObject({
      title: 'Песни у окна',
      description: 'Описание, которое команда сохранила в настройках.',
      openGraph: {
        title: 'Песни у окна',
        description: 'Описание, которое команда сохранила в настройках.',
      },
    });
  });
  it('uses handwritten descriptions and individual sharing titles for the twenty static pages', async () => {
    const metadata = await localizedMetadata({
      locale: 'uk',
      pathname: '/fans/map',
      title: 'Міста спільноти',
      description: 'Повторюваний опис розділу',
    });
    expect(metadata).toMatchObject({
      title: 'Міста спільноти',
      description: ukSeo.cityMap.description,
      openGraph: { title: ukSeo.cityMap.title, description: ukSeo.cityMap.description },
    });
    expect(
      await localizedMetadata({
        locale: 'ru',
        pathname: '/journal/own-slug',
        title: 'Запись',
        description: 'Авторский текст',
      }),
    ).toMatchObject({
      title: 'Запись',
      description: 'Авторский текст',
      openGraph: { title: 'Запись' },
    });
  });
  it('publishes install metadata and a locale-specific image for the page type', async () => {
    const metadata = await localizedMetadata({ locale: 'uk', pathname: '/shop/a-shirt' });
    const image = localizedUrl('uk', '/share/shop');
    expect(metadata).toMatchObject({
      manifest: '/manifest.webmanifest?locale=uk',
      appleWebApp: { capable: true },
      icons: { icon: '/favicon.ico', apple: '/icons/apple-touch-icon.png' },
      openGraph: { images: [{ url: image, width: 1200, height: 630 }] },
      twitter: { card: 'summary_large_image', images: [image] },
    });
  });
  it('escapes editorial script delimiters in JSON-LD', () => {
    const content = pageJsonLd({
      locale: 'uk',
      pathname: '/about',
      title: '</script><script>alert(1)</script>',
      description: 'Опис',
    });
    expect(content).not.toContain('<');
    expect(JSON.parse(content)).toMatchObject({
      inLanguage: 'uk',
      name: '</script><script>alert(1)</script>',
    });
  });
  it('publishes an index containing one sitemap per locale', async () => {
    const response = sitemapIndex();
    expect(response.headers.get('content-type')).toContain('application/xml');
    const body = await response.text();
    expect(body).toContain('<sitemapindex');
    for (const locale of ['ru', 'uk'])
      expect(body).toContain(`${env.NEXT_PUBLIC_SITE_URL}/sitemap/${locale}.xml`);
  });
  it('keeps the requested URL when fallback content uses another language', () => {
    const data: unknown = JSON.parse(
      pageJsonLd({
        locale: 'uk',
        inLanguage: 'ru',
        pathname: '/pages/song',
        title: 'Песня',
        description: '',
      }),
    );
    expect(data).toMatchObject({ url: localizedUrl('uk', '/pages/song'), inLanguage: 'ru' });
  });
  it('exposes locale robots and protects infrastructure from indexing', async () => {
    expect(robotsPolicy().rules).toMatchObject({
      disallow: expect.arrayContaining([
        '/admin',
        '/api',
        '/webhooks',
        '/ru/account',
        '/uk/auth',
        '/ru/onboarding',
      ]),
    });
    expect(localizedRobots('uk')).toContain('Allow: /uk');
    const result = await localeRobots(new Request('http://localhost/uk/robots.txt'), {
      params: Promise.resolve({ locale: 'uk' }),
    });
    expect(result.headers.get('content-language')).toBe('uk');
    expect(await result.text()).toContain('/sitemap/uk.xml');
    const invalid = await localeRobots(new Request('http://localhost/de/robots.txt'), {
      params: Promise.resolve({ locale: 'de' }),
    });
    expect(invalid.status).toBe(404);
  });
});
