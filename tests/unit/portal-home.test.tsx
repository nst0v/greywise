import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PortalHome } from '@/components/templates/portal-home';
import * as featureFlags from '@/config/features';
import { isRouteEnabled, routeIds, routeParent, routePath } from '@/config/routes';
import { getCommonMessages } from '@/i18n/common';
import { locales } from '@/i18n/config';

import type { Locale } from '@/i18n/config';

function renderHome(locale: Locale) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={getCommonMessages(locale)} timeZone="UTC">
      <PortalHome locale={locale} />
    </NextIntlClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe.each(locales)('%s independent portal home', (locale) => {
  it('keeps one main heading and an explicit empty release instead of fabricated media', () => {
    const markup = renderHome(locale);
    const messages = getCommonMessages(locale);
    expect(markup.match(/<h1\b/gu)).toHaveLength(1);
    expect(markup).toContain(messages.home.title);
    expect(markup).toContain(messages.player.empty);
    expect(markup).toContain(messages.portalHome.coverPlaceholder);
    expect(markup).not.toMatch(/<(audio|video)\b/u);
    expect(markup).not.toContain('/checkout');
  });

  it('retains the full enabled root directory for navigation and crawl depth', () => {
    const markup = renderHome(locale);
    const roots = routeIds.filter(
      (route) => route !== 'home' && !routeParent(route) && isRouteEnabled(route),
    );
    for (const route of roots) {
      expect(markup).toContain(`href="/${locale}${routePath(route, locale)}"`);
    }
  });

  it('hides disabled feature sections and links together', () => {
    vi.spyOn(featureFlags, 'isEnabled').mockReturnValue(false);
    const markup = renderHome(locale);
    for (const feature of ['watch', 'journal', 'club', 'events', 'release'])
      expect(markup).not.toContain(`portal-home-${feature}`);
    for (const destination of [
      'music',
      'watch',
      'journal',
      'fans',
      'events',
      'shop',
      'vip',
      'courses',
      'community',
    ])
      expect(markup).not.toContain(`href="/${locale}/${destination}"`);
    expect(markup).toContain(`href="/${locale}/about"`);
  });
});
