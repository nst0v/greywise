import { notFound } from 'next/navigation';
import { createTranslator } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { AuthPage } from '@/components/features/auth/auth-page';
import styles from '@/components/features/auth/auth.module.css';
import { PageLink } from '@/components/ui/page-link';
import { portal } from '@/config/portal';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';

export const metadata = { robots: { index: false, follow: false } };

export default async function Page(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    token?: string;
    telegramChallenge?: string;
    error?: string;
    notice?: string;
  }>;
}) {
  const { notice } = await props.searchParams;
  if (notice !== 'privacy' && notice !== 'rules') return <AuthPage {...props} mode="register" />;
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const auth = await loadNamespace(locale, 'auth');
  const t = createTranslator({ locale, messages: { auth }, namespace: 'auth' });
  return (
    <main className={styles.page} id="main-content">
      <h1>{notice === 'privacy' ? t('signupPrivacy') : t('signupRules')}</h1>
      <div className={styles.form}>
        {notice === 'privacy' ? (
          <>
            <p>{t('signupDataUse')}</p>
            <p>{t('signupVisibility')}</p>
            <p>{t('signupDataContact')}</p>
          </>
        ) : (
          <>
            <p>{t('signupAgeRule', { age: portal.minAge })}</p>
            <p>{t('signupRespectRule')}</p>
          </>
        )}
        <PageLink className={styles.link} href={`/${locale}/auth/register`}>
          {t('register')}
        </PageLink>
      </div>
    </main>
  );
}
