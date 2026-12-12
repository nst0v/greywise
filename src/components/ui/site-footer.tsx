import { getLocale, getTranslations } from 'next-intl/server';

import { CookieNotice } from '@/components/features/CookieNotice';
import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { getNavigationLabels } from '@/components/features/navigation-labels';
import { SafetyLink } from '@/components/features/safety/SafetyLink';
import { isRouteEnabled, navigationGroups, routePath } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { publishedLegalPaths } from '@/modules/content/legal';
import { isDemoSite } from '@/modules/demo/status';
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
  const [labels, policy, published, demo, settings] = await Promise.all([
    getNavigationLabels(locale),
    preview ? null : getSitePolicy(),
    preview ? null : publishedLegalPaths(locale),
    preview ? false : isDemoSite(),
    preview
      ? Promise.resolve({
          telegramUrl: undefined,
          footerCredit: undefined,
          socialLinks: undefined,
          contactEmails: undefined,
        })
      : getSiteSettings(locale),
  ]);

  const enabled = (id: Parameters<typeof isRouteEnabled>[0]) =>
    isRouteEnabled(id) && (!policy || policyRouteEnabled(id, policy));

  const account = enabled('account');
  const directory = navigationGroups.footer.filter((id) => {
    if (!enabled(id)) return false;
    const path = routePath(id, locale);
    return !published || (id !== 'rules' && !path.startsWith('/legal/')) || published.has(path);
  });
  const documents = directory.filter((id) => routePath(id, locale).startsWith('/legal/'));
  const club = ['journal', 'questions', 'polls', 'community'] as const;
  const groups = [
    { title: t('footer.portal'), links: directory.filter((id) => !documents.includes(id)) },
    { title: t('navigation.fans'), links: club.filter(enabled) },
  ];
  const privacy = documents.includes('privacy');
  const cookies = documents.includes('cookies');
  const profiles = settings.socialLinks?.filter((link) => link.label?.trim());

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__intro">
          <Link className="site-footer__brand" href="/">
            <span className="hover-underline">{t('site.name')}</span>
          </Link>
          <p>{t('footer.description')}</p>
          <SafetyLink locale={locale} account={account} />
        </div>
        <nav aria-label={t('footer.navigation')} className="footer-navigation">
          {groups.map(
            (group) =>
              group.links.length > 0 && (
                <div key={group.title}>
                  <h2>{group.title}</h2>
                  {group.links.map((id) => (
                    <Link href={routePath(id, locale)} key={id}>
                      <span className="hover-underline">{labels[id]}</span>
                    </Link>
                  ))}
                </div>
              ),
          )}
        </nav>
        {settings.telegramUrl || profiles?.length || settings.contactEmails?.length ? (
          <div className="site-footer__contacts">
            {settings.telegramUrl && <a href={settings.telegramUrl}>{t('footer.telegram')}</a>}
            {profiles?.map((link) => (
              <a href={link.url} key={link.id} rel="me noopener noreferrer">
                {link.label}
              </a>
            ))}
            {settings.contactEmails?.map((contact) => (
              <a href={`mailto:${contact.email}`} key={contact.id}>
                {contact.label || contact.email}
              </a>
            ))}
          </div>
        ) : null}
        {documents.length > 0 && (
          <nav className="site-footer__documents" aria-label={t('footer.documents')}>
            {documents.map((id) => (
              <Link href={routePath(id, locale)} key={id}>
                <span className="hover-underline">{labels[id]}</span>
              </Link>
            ))}
          </nav>
        )}
        <div className="site-footer__preferences">
          <LocaleSwitcher variant="text" label={t('localeSwitcher.footerLabel')} />
          {!demo && <CookieNotice privacy={privacy} cookies={cookies} />}
        </div>
        {settings.footerCredit && <small>{settings.footerCredit}</small>}
      </div>
    </footer>
  );
}
