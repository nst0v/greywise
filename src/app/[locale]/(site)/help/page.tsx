import { notFound } from 'next/navigation';
import { createTranslator } from 'next-intl';

import { portal } from '@/config/portal';
import { isLocale } from '@/i18n/config';
import { getCatalog } from '@/i18n/messages';
import { Link } from '@/i18n/navigation';
import { localizedMetadata } from '@/modules/seo/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator({
    locale,
    messages: await getCatalog(locale, ['legal']),
    namespace: 'legal',
  });
  return localizedMetadata({ locale, pathname: '/help', title: t('help.title') });
}
export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator({
    locale,
    messages: await getCatalog(locale, ['legal']),
    namespace: 'legal',
  });
  return (
    <main className="home-content" id="main-content">
      <h1>{t('help.title')}</h1>
      <p>{t('help.intro')}</p>
      {portal.legal.supportResources.length ? (
        <ul>
          {portal.legal.supportResources.map((resource) => (
            <li key={resource.url}>
              <a href={resource.url} rel="noopener noreferrer">
                {resource.label[locale]}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t('help.placeholder')}</p>
      )}
      <p>
        <Link href="/rules">{t('help.rules')}</Link>
      </p>
      <p>
        <Link href="/legal/copyright">{t('help.copyright')}</Link>
      </p>
    </main>
  );
}
