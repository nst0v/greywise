import { getLocale, getTranslations } from 'next-intl/server';

import { CookieNotice } from '@/components/features/CookieNotice';
import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { getNavigationLabels } from '@/components/features/navigation-labels';
import { isRouteEnabled, navigationGroups, routePath } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { getSiteSettings } from '@/modules/settings/service';

import type { Locale } from '@/i18n/config';

export async function SiteFooter({
  locale: requestedLocale,
  preview = false,
}: { locale?: Locale; preview?: boolean } = {}) {
  const locale = requestedLocale ?? (await getLocale());
  const t = await getTranslations({ locale });
  const [labels, settings] = await Promise.all([
    getNavigationLabels(locale),
    preview
      ? Promise.resolve({ telegramUrl: undefined, footerCredit: undefined })
      : getSiteSettings(locale),
  ]);

  return (
    <footer className="site-footer">
      <p>{t('footer.description')}</p>
      <nav aria-label={t('footer.navigation')} className="footer-navigation">
        {navigationGroups.footer.filter(isRouteEnabled).map((id) => (
          <Link href={routePath(id, locale)} key={id}>
            {labels[id]}
          </Link>
        ))}
        {settings.telegramUrl ? <a href={settings.telegramUrl}>{t('footer.telegram')}</a> : null}
      </nav>
      <LocaleSwitcher variant="text" />
      <CookieNotice />
      {settings.footerCredit ? <small>{settings.footerCredit}</small> : null}
    </footer>
  );
}
