import { getLocale, getTranslations } from 'next-intl/server';

import { CookieNotice } from '@/components/features/CookieNotice';
import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { getNavigationLabels } from '@/components/features/navigation-labels';
import { isRouteEnabled, navigationGroups, routePath } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { getSiteSettings } from '@/modules/settings/service';

export async function SiteFooter() {
  const locale = await getLocale();
  const t = await getTranslations();
  const [labels, settings] = await Promise.all([getNavigationLabels(), getSiteSettings(locale)]);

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
