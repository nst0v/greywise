import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

import { ThemeToggle } from './theme-toggle';

export async function SiteHeader() {
  const t = await getTranslations('site');

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t('skipToContent')}
      </a>
      <header className="site-header">
        <Link className="wordmark" href="/">
          {t('name')}
        </Link>
        <nav aria-label={t('languages')} className="language-nav">
          <Link href="/" hrefLang="ru" lang="ru" locale="ru">
            {t('russian')}
          </Link>
          <Link href="/" hrefLang="uk" lang="uk" locale="uk">
            {t('ukrainian')}
          </Link>
        </nav>
      </header>
      <div className="theme-control">
        <ThemeToggle />
      </div>
    </>
  );
}
