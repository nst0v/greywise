import { describe, expect, it, vi } from 'vitest';

import { analyticsCsv } from './csv';
import { retentionCohorts } from './report';
import {
  analyticsPath,
  publicPathSchema,
  readCookie,
  referrerHost,
  reportRange,
  visitSchema,
} from './schema';
import { shortLinkDestination } from './short-links';

import type { AnalyticsReport } from './report';

vi.mock('@/lib/payload', () => ({ getPayloadClient: vi.fn() }));

describe('first-party analytics boundaries', () => {
  it('drops unconfigured marketing dimensions instead of storing personal names or phone numbers', () => {
    expect(
      visitSchema.parse({
        path: '/ru/music',
        locale: 'ru',
        utmSource: '+7 999 123-45-67',
        utmMedium: 'Иван Иванов',
        utmCampaign: 'person@example.invalid',
      }),
    ).toMatchObject({ utmSource: '', utmMedium: '', utmCampaign: '' });
  });
  it('aggregates route templates without storing nicknames, private paths or arbitrary slugs', () => {
    expect(analyticsPath('/ru/fans/person@example.invalid')).toBe('/ru/fans/[nickname]');
    expect(analyticsPath('/uk/journal/personal-slug')).toBe('/uk/journal/[slug]');
    expect(analyticsPath('/uk/community/t/123-private-title')).toBe('/uk/community/t/[id]-[slug]');
    expect(analyticsPath('/go/private-link')).toBe('/go/[slug]');
    expect(analyticsPath('/ru/auth/reset/private-token')).toBe('/ru/[untracked]');
    expect(analyticsPath('/unknown/private-token')).toBe('/[untracked]');
  });
  it('stores host only and bounds marketing dimensions without retaining query values', () => {
    expect(referrerHost('https://instagram.com/private?email=person%40example.invalid')).toBe(
      'instagram.com',
    );
    expect(referrerHost('javascript:alert(1)')).toBe('');
    for (const address of [
      'http://192.168.1.1/private',
      'http://[::1]/private',
      'http://0x7f000001',
    ])
      expect(referrerHost(address)).toBe('');
    expect(
      visitSchema.parse({
        path: '/ru/music',
        locale: 'ru',
        utmSource: 'instagram',
        utmMedium: 'bio',
        utmCampaign: 'spring',
        referrer: 'https://instagram.com/?private=1',
      }).utmSource,
    ).toBe('instagram');
    expect(
      visitSchema.parse({ path: '/ru/music', locale: 'ru', utmSource: 'name@example.invalid' })
        .utmSource,
    ).toBe('');
    expect(
      readCookie(
        new Headers({
          cookie: 'other=1; greywiese_analytics_consent=%7B%22analytics%22%3Atrue%7D',
        }),
        'greywiese_analytics_consent',
      ),
    ).toBe('{"analytics":true}');
    expect(readCookie(new Headers({ cookie: 'token=%XX' }), 'token')).toBeNull();
  });
  it.each([
    'https://outside.invalid',
    '//outside.invalid',
    '/\\outside.invalid',
    '/admin',
    '/ru/admin',
    '/api/users',
    '/go/music',
    '/ru/music?token=private',
    '/ru/../admin',
    '/%61dmin',
    '/ru/%2e%2e/admin',
    '/%2foutside.invalid',
    '/ru/%5cadmin',
  ])('rejects unsafe or private short-link destination %s', (path) => {
    expect(publicPathSchema.safeParse(path).success).toBe(false);
    expect(shortLinkDestination(path, null, 'uk')).toBeNull();
  });
  it('uses an independently configured localized slug and falls back without leaking a locale prefix', () => {
    expect(shortLinkDestination('/ru/journal/pesnya', '/journal/pisnia', 'uk')).toBe(
      '/uk/journal/pisnia',
    );
    expect(shortLinkDestination('/ru/music', null, 'uk')).toBe('/uk/music');
    expect(shortLinkDestination('/', null, 'ru')).toBe('/ru');
  });
  it('bounds reports to ninety UTC days and rejects reversed ranges', () => {
    expect(reportRange({ from: '2040-01-02', to: '2040-01-15', format: 'json' })).toEqual({
      since: '2040-01-02T00:00:00.000Z',
      until: '2040-01-16T00:00:00.000Z',
    });
    expect(reportRange({ from: '2040-01-15', to: '2040-01-02', format: 'json' })).toBeNull();
    expect(reportRange({ from: '2040-01-01', to: '2040-05-01', format: 'json' })).toBeNull();
  });
  it('distinguishes zero retention from a future week', () => {
    expect(
      retentionCohorts(
        [
          { week: '2040-01-02', size: 2, age: 0, retained: 2 },
          { week: '2040-01-02', size: 2, age: 1, retained: 1 },
        ],
        '2040-01-16T00:00:00.000Z',
      )[0]?.weeks.slice(0, 4),
    ).toEqual([2, 1, null, null]);
  });
  it('exports localized summaries and neutralizes spreadsheet formulas', () => {
    const report: AnalyticsReport = {
      period: { since: '2040-01-02', until: '2040-01-16' },
      funnel: { visits: 4, registrations: 3, vipPurchases: 1, coursePurchases: 2 },
      daily: [],
      paths: [],
      sources: [
        { referrerHost: '', utmSource: '=malicious()', utmMedium: '', utmCampaign: '', count: 1 },
      ],
      countries: [],
      cohorts: [],
    };
    const csv = analyticsCsv(report, 'uk');
    expect(csv).toContain('Зареєструвалися');
    expect(csv).toContain('"\'=malicious()"');
    expect(csv).not.toContain('Зарегистрировались');
  });
});
