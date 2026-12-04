import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { SectionShell } from '@/components/brand';
import { AdvertisingForm } from '@/components/features/advertising/form';
import styles from '@/components/features/advertising/page.module.css';
import { isLocale } from '@/i18n/config';
import { advertisingCopy } from '@/modules/advertising/copy';
import { leadFormToken } from '@/modules/advertising/spam';
import { localizedMetadata } from '@/modules/seo/metadata';
import { getSitePolicy } from '@/modules/settings/runtime';
import { getSiteSettings } from '@/modules/settings/service';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return localizedMetadata({ locale, pathname: '/press', title: advertisingCopy(locale).title });
}
export default async function PressPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || !(await getSitePolicy()).features.adsPage) notFound();
  setRequestLocale(locale);
  const copy = advertisingCopy(locale);
  const settings = await getSiteSettings(locale);
  const numbers = settings.mediaKitNumbers?.filter((item) => item.label?.trim()) ?? [];
  const formats = settings.adFormats?.filter((item) => item.title?.trim()) ?? [];
  const cases = settings.adCases?.filter((item) => item.title?.trim() && item.body?.trim()) ?? [];
  const price = (currency: string, amount: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount / 100);
  return (
    <main id="main-content">
      <SectionShell title={copy.title} headingLevel={1}>
        <p className="intro">{copy.intro}</p>
      </SectionShell>
      <SectionShell title={copy.audience} surface="olive">
        {numbers.length ? (
          <dl className={styles.metrics}>
            {numbers.map((item) => (
              <div key={item.id}>
                <dt>{item.value.toLocaleString(locale)}</dt>
                <dd>{item.label}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>{copy.unmeasured}</p>
        )}
        {settings.audienceDescription ? <p>{settings.audienceDescription}</p> : null}
      </SectionShell>
      <SectionShell title={copy.formats}>
        {formats.length ? (
          <ul className={styles.formats}>
            {formats.map((item) => (
              <li key={item.id}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <p>
                  {copy.from} {price(item.currency, item.amount)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p>{copy.noFormats}</p>
        )}
      </SectionShell>
      <SectionShell title={copy.cases} surface="ink">
        {cases.length ? (
          cases.map((item) => (
            <article key={item.id}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              {item.placeholder ? <small>{copy.example}</small> : null}
            </article>
          ))
        ) : (
          <article>
            <h3>{copy.sampleTitle}</h3>
            <p>{copy.sampleBody}</p>
            <small>{copy.example}</small>
          </article>
        )}
      </SectionShell>
      <SectionShell title={copy.contact}>
        <AdvertisingForm locale={locale} token={leadFormToken()} />
      </SectionShell>
    </main>
  );
}
