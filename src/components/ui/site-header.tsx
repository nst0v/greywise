import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import { HeaderSearch } from '@/components/features/forum/HeaderSearch';
import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { MiniPlayerButton } from '@/components/features/MiniPlayer';
import { MobileMenu } from '@/components/features/MobileMenu';
import { getNavigationLabels } from '@/components/features/navigation-labels';
import { NotificationBell } from '@/components/features/notifications/bell';
import { HeaderDisclosure } from '@/components/ui/header-disclosure';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { isEnabled } from '@/config/features';
import { isRouteEnabled, navigationGroups, routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { Link } from '@/i18n/navigation';
import { contentViewer } from '@/modules/public-content/service';
import { policyRouteEnabled } from '@/modules/settings/policy';
import { getSitePolicy } from '@/modules/settings/runtime';
import { getSiteSettings } from '@/modules/settings/service';

import type { Locale } from '@/i18n/config';

export async function SiteHeader({
  locale: requestedLocale,
  preview = false,
}: { locale?: Locale; preview?: boolean } = {}) {
  const locale = requestedLocale ?? (await getLocale());
  const requestHeaders = await headers();
  const pathname = requestHeaders.get('x-site-pathname');
  const isCurrent = (href: string) => pathname === `/${locale}${href === '/' ? '' : href}`;
  const t = await getTranslations({ locale });
  const [labels, settings, forum] = await Promise.all([
    getNavigationLabels(locale),
    preview
      ? Promise.resolve({ announcement: undefined, siteTitle: undefined })
      : getSiteSettings(locale),
    isEnabled('forum') ? loadNamespace(locale, 'forum') : Promise.resolve(null),
  ]);
  const policy = preview ? null : await getSitePolicy();
  const routeEnabled = (id: Parameters<typeof isRouteEnabled>[0]) =>
    isRouteEnabled(id) && (!policy || policyRouteEnabled(id, policy));
  const tabs = navigationGroups.mobile.filter(routeEnabled).map((id) => ({
    href: routePath(id, locale),
    label: id === 'fans' ? t('navigation.club') : labels[id],
  }));
  const items = navigationGroups.sheet.filter(routeEnabled).map((id) => ({
    href: routePath(id, locale),
    label: labels[id],
  }));
  items.push({ href: '/help', label: t('safety.help') });
  if (routeEnabled('account')) items.push({ href: '/account/safety', label: t('safety.center') });
  const more = navigationGroups.more.filter(routeEnabled);
  const accountEnabled = routeEnabled('account');
  const musicEnabled = routeEnabled('music');
  const viewer =
    accountEnabled && !preview && requestHeaders.get('cookie')?.includes('payload-token=')
      ? await contentViewer()
      : null;

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t('site.skipToContent')}
      </a>
      <header className="site-header">
        <div className="site-brand">
          <Link
            aria-current={isCurrent(routePath('home', locale)) ? 'page' : undefined}
            className="wordmark"
            href={routePath('home', locale)}
          >
            {settings.siteTitle || t('site.name')}
          </Link>
          {settings.announcement ? (
            <p className="site-announcement">{settings.announcement}</p>
          ) : null}
        </div>
        <nav aria-label={t('site.navigation')} className="desktop-navigation">
          {navigationGroups.desktop.filter(routeEnabled).map((id) => (
            <Link
              aria-current={isCurrent(routePath(id, locale)) ? 'page' : undefined}
              href={routePath(id, locale)}
              key={id}
            >
              {labels[id]}
            </Link>
          ))}
          {more.length > 0 ? (
            <HeaderDisclosure className="more-navigation" label={t('navigation.more')}>
              <div className="more-navigation__links">
                {more.map((id) => (
                  <Link
                    aria-current={isCurrent(routePath(id, locale)) ? 'page' : undefined}
                    href={routePath(id, locale)}
                    key={id}
                  >
                    {labels[id]}
                  </Link>
                ))}
                <Link href="/help">{t('safety.help')}</Link>
              </div>
            </HeaderDisclosure>
          ) : null}
        </nav>
        <div className="header-actions">
          <div className="desktop-locale">
            <LocaleSwitcher />
          </div>
          <ThemeToggle />
          {forum ? (
            <NextIntlClientProvider locale={locale} messages={{ forum }}>
              <HeaderSearch locale={locale} label={labels.search} loadingLabel={forum.loading} />
            </NextIntlClientProvider>
          ) : null}
          {viewer?.user && isLocale(locale) ? <NotificationBell locale={locale} /> : null}
          {accountEnabled ? (
            <Link
              aria-current={isCurrent(routePath('account', locale)) ? 'page' : undefined}
              href={routePath('account', locale)}
            >
              {viewer?.user ? labels.account : t('navigation.login')}
            </Link>
          ) : null}
          {musicEnabled ? <MiniPlayerButton /> : null}
        </div>
      </header>
      <MobileMenu items={items} tabs={tabs} />
    </>
  );
}
