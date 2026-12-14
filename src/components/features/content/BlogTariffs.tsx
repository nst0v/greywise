import { ArrowUpRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { ArtistImage } from '@/components/ui/media';
import { PageLink } from '@/components/ui/page-link';
import { courseComparison } from '@/modules/courses/comparison';
import { contentCopy } from '@/modules/public-content/copy';

import { WaitlistForm } from './MutationButton';
import { TariffCarousel } from './TariffCarousel';
import { QuoteLink, TariffCheckout } from './TariffCheckout';
import { TariffFeature } from './TariffFeature';

import type { PublicContent } from '@/modules/public-content/types';

import '@/styles/blog-tariffs.css';
import '@/styles/tariff-interactions.css';

export function BlogCourseTitle({
  doc,
  catalog = false,
}: {
  doc: PublicContent;
  catalog?: boolean;
}) {
  const copy = contentCopy(doc.locale);
  return (
    <header className="blog-course">
      {catalog ? (
        <div className="blog-course__line">
          <h1 className="brand-overline">{copy.sections.courses}</h1>
          <PageLink href={`/${doc.locale}${doc.pathname}`}>
            {doc.title}
            <ArrowUpRight size={16} aria-hidden />
          </PageLink>
        </div>
      ) : (
        <>
          <PageLink className="brand-overline" href={`/${doc.locale}/courses`}>
            {copy.sections.courses}
          </PageLink>
          <h1 className="brand-title">{doc.title}</h1>
          <p>{doc.description}</p>
          <p className="brand-overline">{doc.durationLabel}</p>
        </>
      )}
    </header>
  );
}

export async function BlogTariffs({ doc }: { doc: PublicContent }) {
  const { locale } = doc;
  const copy = contentCopy(locale);
  const t = await getTranslations({ locale, namespace: 'courses' });
  const { offers, account, waitlist } = await courseComparison(doc);
  const short = { solo: t('solo'), group: t('group'), personal: t('personal') };
  return (
    <section className="blog-tariffs surface-paper" id="tariffs" aria-labelledby="tariffs-title">
      <header className="blog-tariffs__head" id="course-plans">
        <div className="blog-tariffs__watermark" data-title={t('title')} aria-hidden />
        <h2>
          <span id="tariffs-title">{t('title')}</span> {t('note')}
        </h2>
      </header>
      {waitlist ? <WaitlistForm id={doc.id} locale={locale} copy={copy} /> : null}
      {!offers.length ? (
        <p>{copy.empty}</p>
      ) : (
        <TariffCarousel
          label={t('title')}
          labels={offers.map(({ tariff, kind }) => (kind ? short[kind] : tariff.name))}
        >
          {offers.map(({ tariff, soldOut, limited, prices, features }, index) => {
            const [main, ...alternatives] = prices;
            const amount = prices
              .flatMap((price) => (price.monthly ? [price.monthly] : []))
              .join(' / ');
            const monthly = amount && t('from', { amount });
            const links = prices.map(({ href, value }) =>
              href ? <QuoteLink key={href} href={href} value={value} /> : null,
            );
            return (
              <article key={tariff.id ?? index} className={`blog-tariff surface-${tariff.style}`}>
                <div className="blog-tariff__portrait">
                  <ArtistImage
                    {...tariff.photo}
                    alt={tariff.photo?.alt ?? tariff.name}
                    placeholderLabel={tariff.name}
                    fallbackLabel={tariff.name}
                    aspect="1:1"
                    sizes="(min-width: 1440px) 406px, (min-width: 960px) 30vw, (min-width: 544px) 456px, 86vw"
                    priority={index === 1}
                  />
                  {limited && <span>{t('limited')}</span>}
                </div>
                <h3>{tariff.name}</h3>
                <ul>
                  {features.map(({ text, months, ...feature }, row) => (
                    <TariffFeature
                      key={row}
                      {...feature}
                      text={months === undefined ? text : t('access', { label: text, months })}
                      excludedLabel={t('excluded')}
                    />
                  ))}
                </ul>
                <div className="blog-tariff__prices">
                  {main ? (
                    <>
                      <p className="blog-tariff__price">{main.value}</p>
                      {alternatives.map(({ value }) => (
                        <p key={value}>{t('alternative', { amount: value })}</p>
                      ))}
                      <p className="blog-tariff__tax">{t('sellerNote')}</p>
                      {monthly && (
                        <p className="blog-tariff__monthly">
                          <span>{monthly}</span> {t('monthly')}
                        </p>
                      )}
                    </>
                  ) : (
                    <p>{copy.priceUnavailable}</p>
                  )}
                </div>
                <div className="blog-tariff__actions">
                  {account ? (
                    <PageLink href={account} className="blog-tariff__button">
                      {t('myCourses')}
                    </PageLink>
                  ) : main?.href ? (
                    <>
                      <TariffCheckout
                        label={t('buy')}
                        title={tariff.name}
                        close={copy.close}
                        description={t('chooseCurrency')}
                      >
                        {links}
                      </TariffCheckout>
                      {monthly && (
                        <TariffCheckout
                          label={t('installment')}
                          title={tariff.name}
                          close={copy.close}
                          monthly={`${monthly} ${t('monthly')}`}
                          description={t('installmentNotice')}
                        >
                          <p className="brand-overline">{t('fullPrice')}</p>
                          {links}
                        </TariffCheckout>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      className="blog-tariff__button blog-tariff__button--outline"
                      disabled
                    >
                      {soldOut ? t('soldOut') : copy.comingSoon}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </TariffCarousel>
      )}
    </section>
  );
}
