import { getTranslations } from 'next-intl/server';

import { CookieNotice } from '@/components/features/CookieNotice';
import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { Link } from '@/i18n/navigation';

export async function SiteFooter() {
  const t = await getTranslations();

  return (
    <footer className="site-footer">
      <p>{t('footer.description')}</p>
      <nav aria-label={t('footer.navigation')} className="footer-navigation">
        <Link href="/about">{t('navigation.about')}</Link>
        <Link href="/privacy">{t('navigation.privacy')}</Link>
      </nav>
      <LocaleSwitcher variant="text" />
      <CookieNotice />
    </footer>
  );
}
