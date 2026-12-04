import { getLocale, getTranslations } from 'next-intl/server';

import { CookieNotice } from '@/components/features/CookieNotice';
import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { getNavigationLabels } from '@/components/features/navigation-labels';
import { isRouteEnabled, navigationGroups, routePath } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { policyRouteEnabled } from '@/modules/settings/policy';
import { getSitePolicy } from '@/modules/settings/runtime';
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
      ? Promise.resolve({
          telegramUrl: undefined,
          footerCredit: undefined,
          socialLinks: undefined,
          contactEmails: undefined,
        })
      : getSiteSettings(locale),
  ]);

  const policy = preview ? null : await getSitePolicy();
  const enabled = (id: Parameters<typeof isRouteEnabled>[0]) =>
    isRouteEnabled(id) && (!policy || policyRouteEnabled(id, policy));

  return (
    <footer className="site-footer">
      <p>{t('footer.description')}</p>
      <nav aria-label={t('footer.navigation')} className="footer-navigation">
        {navigationGroups.footer.filter(enabled).map((id) => (
          <Link href={routePath(id, locale)} key={id}>
            {labels[id]}
          </Link>
        ))}
        {settings.telegramUrl ? <a href={settings.telegramUrl}>{t('footer.telegram')}</a> : null}
      </nav>
      {settings.socialLinks
        ?.filter((link) => link.label?.trim())
        .map((link) => (
          <a href={link.url} key={link.id} rel="me noopener noreferrer">
            {link.label}
          </a>
        ))}
      {settings.contactEmails?.map((contact) => (
        <a href={`mailto:${contact.email}`} key={contact.id}>
          {contact.label || contact.email}
        </a>
      ))}
      <LocaleSwitcher variant="text" label={t('localeSwitcher.footerLabel')} />
      <CookieNotice />
      {settings.footerCredit ? <small>{settings.footerCredit}</small> : null}
    </footer>
  );
}
