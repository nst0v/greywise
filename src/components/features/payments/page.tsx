import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { z } from 'zod';

import { SectionShell } from '@/components/brand';
import { PillButton } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';
import { isLocale, type Locale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { env } from '@/lib/env';
import { AuthError } from '@/modules/auth/guards';
import {
  checkoutQuery,
  getBilling,
  getCheckoutItem,
  getMyCourses,
  getOwnPayment,
  getPricing,
} from '@/modules/payments/queries';

import { Billing } from './billing';
import { Checkout, FakeCheckout } from './checkout';
import { formatMoney } from './format';
import styles from './payments.module.css';
import { Pricing } from './pricing';
import { RefreshStatus } from './refresh';
import { PaymentStatus } from './status';

import type { ReactNode } from 'react';

export type PaymentPageMode = 'pricing' | 'checkout' | 'fake' | 'result' | 'billing' | 'courses';
export type PaymentPageProps = {
  params: Promise<{ locale: string; id?: string; result?: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

async function privateRead<T>(locale: Locale, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) redirect(`/${locale}/auth/login`);
    if (typeof error === 'object' && error && 'status' in error && error.status === 404) notFound();
    throw error;
  }
}

export async function PaymentPage({
  mode,
  params,
  searchParams,
}: PaymentPageProps & { mode: PaymentPageMode }) {
  const route = await params;
  const { locale } = route;
  if (
    !isLocale(locale) ||
    !isEnabled('account') ||
    (mode === 'pricing' && !isEnabled('vip')) ||
    (mode === 'courses' && !isEnabled('courses'))
  )
    notFound();
  setRequestLocale(locale);
  const payments = await loadNamespace(locale, 'payments');
  const shop = await loadNamespace(locale, 'shop');
  const shopCheckoutEnabled = isEnabled('shopCheckout');
  const t = await getTranslations({ locale, namespace: 'payments' });
  const requestHeaders = new Headers(await headers());
  const query = (await searchParams) ?? {};
  const pagination = z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .safeParse(query.page ?? '1');
  if (!pagination.success) notFound();
  const page = pagination.data;
  const testMode = env.PAYMENTS_MODE === 'test';
  const giftsEnabled = isEnabled('giftSubscriptions');
  let title = '';
  let intro: string | undefined;
  let content: ReactNode;
  if (mode === 'pricing') {
    title = t('pricingTitle');
    intro = t('pricingIntro');
    const data = await getPricing(locale, requestHeaders);
    content = (
      <>
        <Pricing plans={data.plans} locale={locale} initialCurrency={data.currency} />
        <section className={styles.faq}>
          <h2>{t('faqTitle')}</h2>
          <details>
            <summary>{t('faqAccessQuestion')}</summary>
            <p>{t('faqAccessAnswer')}</p>
          </details>
          <details>
            <summary>{t('faqCancelQuestion')}</summary>
            <p>{t('faqCancelAnswer')}</p>
          </details>
          <details>
            <summary>{t('faqYearQuestion')}</summary>
            <p>{t('faqYearAnswer')}</p>
          </details>
          <details>
            <summary>{t('faqCurrencyQuestion')}</summary>
            <p>{t('faqCurrencyAnswer')}</p>
          </details>
        </section>
        <nav className="content-actions">
          <PillButton href={`/${locale}/account/billing`} variant="outline">
            {t('billing')}
          </PillButton>
        </nav>
      </>
    );
  } else if (mode === 'checkout') {
    title = t('checkoutTitle');
    const parsed = checkoutQuery.safeParse(query);
    if (!parsed.success) notFound();
    const item = await privateRead(locale, () =>
      getCheckoutItem(locale, parsed.data, requestHeaders),
    );
    if (!item) notFound();
    content = <Checkout item={item} locale={locale} giftsEnabled={giftsEnabled} />;
  } else if (mode === 'fake' || mode === 'result') {
    const id = z.coerce
      .number()
      .int()
      .positive()
      .safeParse(mode === 'fake' ? route.id : query.payment);
    if (!id.success) notFound();
    const payment = await privateRead(locale, () => getOwnPayment(id.data, requestHeaders));
    if (mode === 'fake') {
      if (!testMode || payment.provider !== 'fake') notFound();
      title = t('fakeTitle');
      content = (
        <>
          <p className={styles.price}>{formatMoney(payment.amount, payment.currency, locale)}</p>
          <FakeCheckout id={payment.id} locale={locale} />
        </>
      );
    } else {
      if (!['success', 'failed', 'pending'].includes(route.result ?? '')) notFound();
      title =
        payment.status === 'succeeded'
          ? t('successTitle')
          : payment.status === 'pending'
            ? t('pendingTitle')
            : payment.status === 'refunded'
              ? t('refundedTitle')
              : t('failedTitle');
      intro =
        payment.status === 'succeeded'
          ? t('successBody')
          : payment.status === 'pending'
            ? t('pendingBody')
            : payment.status === 'refunded'
              ? t('refundedBody')
              : t('failedBody');
      content = (
        <div className={styles.panel}>
          <p>
            {t('paymentNumber', { id: payment.id })} · <PaymentStatus status={payment.status} />
          </p>
          <RefreshStatus />
          <div className="content-actions">
            {shopCheckoutEnabled && payment.order ? (
              <PillButton
                href={`/${locale}/shop/orders/${typeof payment.order === 'number' ? payment.order : payment.order.id}`}
              >
                {shop.openOrder}
              </PillButton>
            ) : null}
            <PillButton href={`/${locale}/account/billing`}>{t('billing')}</PillButton>
            <PillButton href={`/${locale}/account/courses`} variant="outline">
              {t('myCourses')}
            </PillButton>
            <PillButton href={`/${locale}/vip`} variant="outline">
              {t('backToPricing')}
            </PillButton>
          </div>
        </div>
      );
    }
  } else if (mode === 'billing') {
    intro = t('billingIntro');
    const data = await privateRead(locale, () => getBilling(locale, requestHeaders, page));
    content = (
      <Billing data={data} locale={locale} testMode={testMode} giftsEnabled={giftsEnabled} />
    );
  } else {
    const courses = await privateRead(locale, () => getMyCourses(locale, requestHeaders, page));
    content = (
      <div className={styles.panel}>
        {!courses.docs.length ? (
          <p>{t('emptyCourses')}</p>
        ) : (
          <ul className={styles.history}>
            {courses.docs.flatMap((enrollment) => {
              const course = enrollment.course;
              return typeof course === 'number' || !course.slug
                ? []
                : [
                    <li key={enrollment.id}>
                      <h2>{course.title}</h2>
                      <PillButton href={`/${locale}/courses/${course.slug}`} variant="outline">
                        {t('backToCourse')}
                      </PillButton>
                    </li>,
                  ];
            })}
          </ul>
        )}
        <nav className="content-actions">
          {page > 1 ? (
            <PillButton href={`/${locale}/account/courses?page=${page - 1}`} variant="outline">
              {t('previous')}
            </PillButton>
          ) : null}
          {courses.hasNextPage ? (
            <PillButton href={`/${locale}/account/courses?page=${page + 1}`} variant="outline">
              {t('next')}
            </PillButton>
          ) : null}
          <PillButton href={`/${locale}/courses`} variant="outline">
            {t('browseCourses')}
          </PillButton>
        </nav>
      </div>
    );
  }
  if (mode === 'billing' || mode === 'courses')
    return (
      <div className={styles.account}>
        {intro && <p>{intro}</p>}
        {testMode && <p className={styles.notice}>{t('testMode')}</p>}
        {content}
      </div>
    );
  return (
    <NextIntlClientProvider messages={{ payments }}>
      <main id="main-content" className={styles.page}>
        <SectionShell
          title={title}
          intro={intro}
          headingLevel={1}
          surface={mode === 'pricing' ? 'peach' : 'paper'}
        >
          {testMode ? <p className={styles.notice}>{t('testMode')}</p> : null}
          {content}
        </SectionShell>
      </main>
    </NextIntlClientProvider>
  );
}
