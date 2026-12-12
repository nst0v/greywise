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
import { MenuLinks, type MenuItem } from '@/components/ui/menu-links';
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
  const menuItem = (
    id: (typeof navigationGroups.more)[number] | (typeof navigationGroups.sheet)[number],
  ): MenuItem => ({
    href: routePath(id, locale),
    label: labels[id],
    group: ['community', 'polls', 'journal', 'questions'].includes(id)
      ? 'community'
      : ['about', 'press', 'faq', 'rules'].includes(id)
        ? 'info'
        : 'projects',
  });
  const help: MenuItem = { href: '/help', label: t('safety.help'), group: 'info' };
  const items = navigationGroups.sheet.filter(routeEnabled).map(menuItem);
  items.push(help);
  if (routeEnabled('account'))
    items.push({ href: '/account/safety', label: t('safety.center'), group: 'info' });
  const more = navigationGroups.more.filter(routeEnabled).map(menuItem);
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
              <span className="hover-underline">{labels[id]}</span>
            </Link>
          ))}
          {more.length > 0 ? (
            <HeaderDisclosure indicator className="more-navigation" label={t('navigation.more')}>
              <div className="more-navigation__links">
                <MenuLinks items={[...more, help]} />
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
              <span className="hover-underline">
                {viewer?.user ? labels.account : t('navigation.login')}
              </span>
            </Link>
          ) : null}
          {musicEnabled ? <MiniPlayerButton /> : null}
        </div>
      </header>
      <MobileMenu items={items} tabs={tabs} />
    </>
  );
}
