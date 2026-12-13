import { UserRound } from 'lucide-react';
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
import { MenuLinks, NavigationLink, type MenuItem } from '@/components/ui/menu-links';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { isRouteEnabled, navigationGroups, routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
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
  const t = await getTranslations({ locale });
  const [labels, settings, policy] = await Promise.all([
    getNavigationLabels(locale),
    preview
      ? Promise.resolve({ announcement: undefined, siteTitle: undefined })
      : getSiteSettings(locale),
    preview ? null : getSitePolicy(),
  ]);
  const routeEnabled = (id: Parameters<typeof isRouteEnabled>[0]) =>
    isRouteEnabled(id) && (!policy || policyRouteEnabled(id, policy));
  const tabs = navigationGroups.mobile.filter(routeEnabled).map((id) => ({
    id,
    href: routePath(id, locale),
    label: labels[id],
  }));
  const menuItem = (id: (typeof navigationGroups.sheet)[number]): MenuItem => {
    const link = { href: routePath(id, locale), label: labels[id] };
    if (id === 'fans') {
      const hint =
        routeEnabled('gallery') && routeEnabled('contests')
          ? t('navigation.fansHint')
          : t('navigation.membersHint');
      return { ...link, group: 'community', hint };
    }
    if (id === 'questions') return { ...link, group: 'community' };
    if (id === 'vip') return { ...link, group: 'subscription', hint: t('navigation.vipHint') };
    return {
      ...link,
      group: ['about', 'press', 'faq', 'rules'].includes(id) ? 'info' : 'projects',
    };
  };
  const help: MenuItem = { href: '/help', label: t('safety.help'), group: 'info' };
  const accountEnabled = routeEnabled('account');
  const menuEnabled = (id: (typeof navigationGroups.sheet)[number]) =>
    routeEnabled(id) && (id !== 'vip' || accountEnabled);
  const items = navigationGroups.sheet.filter(menuEnabled).map(menuItem);
  items.push(help);
  if (accountEnabled)
    items.push({ href: '/account/safety', label: t('safety.center'), group: 'info' });
  const more = navigationGroups.more.filter(menuEnabled).map(menuItem);
  const musicEnabled = routeEnabled('music');
  const [forum, viewer] = await Promise.all([
    routeEnabled('search') ? loadNamespace(locale, 'forum') : null,
    accountEnabled && !preview && requestHeaders.get('cookie')?.includes('payload-token=')
      ? contentViewer()
      : null,
  ]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t('site.skipToContent')}
      </a>
      <header className="site-header">
        <div className="site-brand">
          <NavigationLink className="wordmark" href={routePath('home', locale)}>
            {settings.siteTitle || t('site.name')}
          </NavigationLink>
          {settings.announcement ? (
            <p className="site-announcement">{settings.announcement}</p>
          ) : null}
        </div>
        <nav aria-label={t('site.navigation')} className="desktop-navigation">
          {navigationGroups.desktop.filter(routeEnabled).map((id) => (
            <NavigationLink href={routePath(id, locale)} key={id} section>
              <span className="hover-underline">{labels[id]}</span>
            </NavigationLink>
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
          {musicEnabled ? <MiniPlayerButton /> : null}
          {accountEnabled ? (
            <NavigationLink
              className={viewer?.user ? 'header-profile' : 'header-login'}
              href={routePath('account', locale)}
            >
              {viewer?.user ? (
                <>
                  <UserRound size={20} strokeWidth={1.7} aria-hidden />
                  <span>{labels.account}</span>
                </>
              ) : (
                t('navigation.login')
              )}
            </NavigationLink>
          ) : null}
        </div>
      </header>
      <MobileMenu items={items} tabs={tabs} />
    </>
  );
}
