import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import {
  SampleEvents,
  SampleHome,
  SampleMusic,
  SampleProfile,
  SampleShop,
  SampleWatch,
} from '@/components/templates/portal-blueprints';
import { getDesignTranslator, SampleFans } from '@/components/templates/portal-samples';
import { getCommonMessages } from '@/i18n/common';
import { locales } from '@/i18n/config';

const templates = [
  ['home', SampleHome],
  ['music', SampleMusic],
  ['watch', SampleWatch],
  ['events', SampleEvents],
  ['shop', SampleShop],
  ['profile', SampleProfile],
  ['fans', SampleFans],
] as const;

describe.each(locales)('%s portal blueprint previews', (locale) => {
  it.each(templates)(
    '%s is explicitly a preview without a payment or upload endpoint',
    async (name, Template) => {
      const t = await getDesignTranslator(locale);
      const markup = renderToStaticMarkup(
        <NextIntlClientProvider locale={locale} messages={getCommonMessages(locale)} timeZone="UTC">
          <Template locale={locale} t={t} />
        </NextIntlClientProvider>,
      );
      expect(markup).toContain(`data-sample="${name}"`);
      expect(markup).not.toContain('/checkout');
      expect(markup).not.toContain('type="file"');
      expect(markup).not.toContain('method="post"');
      expect(markup).not.toContain('<audio');
      expect(markup).not.toContain('<video');
    },
  );

  it('makes home a portal with music, stories and community instead of a course offer', async () => {
    const t = await getDesignTranslator(locale);
    const markup = renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={getCommonMessages(locale)} timeZone="UTC">
        <SampleHome locale={locale} t={t} />
      </NextIntlClientProvider>,
    );
    const classNames = [
      'portal-home-hero',
      'portal-home-watch',
      'portal-home-journal',
      'portal-home-club',
      'portal-home-events',
      'portal-home-directory',
    ];
    let previous = -1;
    for (const className of classNames) {
      const current = markup.indexOf(className);
      expect(current).toBeGreaterThan(previous);
      previous = current;
    }
    for (const salesPattern of ['plan-card', 'chat-faq', 'viewfinder', 'audience-checklist'])
      expect(markup).not.toContain(salesPattern);
    expect(markup).toContain(getCommonMessages(locale).portalHome.eventEmpty);
  });

  it('exposes all fan-hub destinations without inventing a member of the month', async () => {
    const t = await getDesignTranslator(locale);
    const common = getCommonMessages(locale);
    const markup = renderToStaticMarkup(<SampleFans locale={locale} t={t} />);
    for (const destination of ['videos', 'gallery', 'contests', 'leaderboard', 'map', 'badges']) {
      expect(markup).toContain(`href="/${locale}/fans/${destination}"`);
    }
    expect(markup).toContain(common.routes.fanOfMonth);
    expect(markup).toContain(t('memberMonthHint'));
    expect(markup).not.toContain('href="/fans/preview-fan"');
  });
});
