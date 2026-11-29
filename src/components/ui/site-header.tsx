import { getTranslations } from 'next-intl/server';

import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { MobileMenu } from '@/components/features/MobileMenu';
import { Link } from '@/i18n/navigation';

import { ThemeToggle } from './theme-toggle';

export async function SiteHeader() {
  const t = await getTranslations();

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t('site.skipToContent')}
      </a>
      <header className="site-header">
        <Link className="wordmark" href="/">
          {t('site.name')}
        </Link>
        <nav aria-label={t('site.navigation')} className="desktop-navigation">
          <Link href="/">{t('navigation.home')}</Link>
          <Link href="/about">{t('navigation.about')}</Link>
        </nav>
        <div className="desktop-locale">
          <LocaleSwitcher />
        </div>
        <MobileMenu />
      </header>
      <div className="theme-control">
        <ThemeToggle />
      </div>
    </>
  );
}
