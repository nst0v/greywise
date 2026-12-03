'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PillButton } from '@/components/ui/primitives';

import { postPaymentAction } from './api';
import { formatMoney, formatPaymentDate } from './format';
import styles from './payments.module.css';
import { PaymentStatus } from './status';

import type { Locale } from '@/i18n/config';
import type { getBilling, PlanView } from '@/modules/payments/queries';
import type { Subscription } from '@/payload-types';

type BillingData = Awaited<ReturnType<typeof getBilling>>;

function SubscriptionControls({
  subscription,
  plans,
  locale,
  testMode,
  timezone,
}: {
  subscription: Subscription;
  plans: PlanView[];
  locale: Locale;
  testMode: boolean;
  timezone: string;
}) {
  const t = useTranslations('payments');
  const router = useRouter();
  const planId = typeof subscription.plan === 'number' ? subscription.plan : subscription.plan.id;
  const [plan, setPlan] = useState(planId);
  const [interval, setInterval] = useState<'month' | 'year'>(subscription.interval ?? 'month');
  const [retention, setRetention] = useState(false);
  const mutation = useMutation({
    mutationFn: ({ action, data }: { action: string; data?: object }) =>
      postPaymentAction(action, { subscriptionId: subscription.id, ...data }),
    onSuccess: () => {
      router.refresh();
      setRetention(false);
    },
  });
  const action = (name: string, data?: object) => mutation.mutate({ action: name, data });
  const pause = () => action('pause');
  const cancel = () => action('cancel');
  const renewSuccess = () => action('simulate-renewal', { status: 'succeeded' });
  const renewFailure = () => action('simulate-renewal', { status: 'failed' });
  const currentLevel = plans.find((candidate) => candidate.id === planId)?.level ?? 0;
  const cheaperPlan = [...plans]
    .sort((a, b) => b.level - a.level)
    .find(
      (candidate) =>
        candidate.level < currentLevel &&
        candidate.prices.some(
          (price) =>
            price.currency === subscription.currency &&
            price.interval === subscription.interval &&
            price.amount < subscription.amount,
        ),
    );
  const chooseCheaper = () => {
    if (cheaperPlan)
      action('change-plan', { planId: cheaperPlan.id, interval: subscription.interval });
  };
  const nextPlanId =
    typeof subscription.nextPlan === 'number' ? subscription.nextPlan : subscription.nextPlan?.id;
  const nextPlan = plans.find((candidate) => candidate.id === nextPlanId);
  const title =
    typeof subscription.plan === 'number'
      ? plans.find((candidate) => candidate.id === planId)?.name
      : subscription.plan.name;
  return (
    <>
      <h3>{title}</h3>
      <p>
        <PaymentStatus status={subscription.status} />
      </p>
      <p>
        {t('currentAmount')}: {formatMoney(subscription.amount, subscription.currency, locale)} ·{' '}
        {subscription.interval === 'year' ? t('perYear') : t('perMonth')}
      </p>
      {nextPlan ? (
        <p>
          {t('scheduledChange')}: {nextPlan.name} ·{' '}
          {subscription.nextInterval === 'year' ? t('perYear') : t('perMonth')}
        </p>
      ) : null}
      {subscription.pauseUntil ? (
        <p>
          {t('pausedUntil')}:{' '}
          <time dateTime={subscription.pauseUntil}>
            {formatPaymentDate(subscription.pauseUntil, locale, timezone)}
          </time>
        </p>
      ) : null}
      {subscription.currentPeriodEnd ? (
        <p>
          {subscription.status === 'canceled' || subscription.pauseUntil
            ? t('accessUntil')
            : t('nextCharge')}
          :{' '}
          <time dateTime={subscription.currentPeriodEnd}>
            {formatPaymentDate(subscription.currentPeriodEnd, locale, timezone)}
          </time>
        </p>
      ) : null}
      {subscription.graceEndsAt && subscription.status === 'pastDue' ? (
        <p>
          {t('graceUntil')}:{' '}
          <time dateTime={subscription.graceEndsAt}>
            {formatPaymentDate(subscription.graceEndsAt, locale, timezone)}
          </time>
        </p>
      ) : null}
      {subscription.status === 'pastDue' ? (
        <PillButton
          href={`/${locale}/checkout?kind=subscription&productId=${nextPlanId ?? planId}&currency=${subscription.currency}&interval=${subscription.nextInterval ?? subscription.interval}`}
        >
          {t('retryPayment')}
        </PillButton>
      ) : null}
      {subscription.status === 'active' ? (
        <>
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              action('change-plan', { planId: plan, interval });
            }}
          >
            <h4>{t('changePlan')}</h4>
            <label>
              {t('plan')}
              <select value={plan} onChange={(event) => setPlan(Number(event.target.value))}>
                {plans.map((candidate) => (
                  <option value={candidate.id} key={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('month')} / {t('year')}
              <select
                value={interval}
                onChange={(event) => setInterval(event.target.value === 'year' ? 'year' : 'month')}
              >
                <option value="month">{t('month')}</option>
                <option value="year">{t('year')}</option>
              </select>
            </label>
            <div className="content-actions">
              <PillButton type="submit" variant="outline" disabled={mutation.isPending}>
                {t('scheduleChange')}
              </PillButton>
              {interval === subscription.interval &&
              plan !== planId &&
              (plans.find((candidate) => candidate.id === plan)?.level ?? 0) >
                (plans.find((candidate) => candidate.id === planId)?.level ?? 0) ? (
                <PillButton
                  href={`/${locale}/checkout?kind=subscription&productId=${plan}&currency=${subscription.currency}&interval=${interval}&upgrade=1`}
                  variant="outline"
                >
                  {t('upgrade')}
                </PillButton>
              ) : null}
            </div>
          </form>
          {!retention ? (
            <PillButton variant="outline" onClick={() => setRetention(true)}>
              {t('cancel')}
            </PillButton>
          ) : (
            <section className={styles.notice}>
              <h4>{t('retentionTitle')}</h4>
              <p>{t('retentionBody')}</p>
              <div className="content-actions">
                <PillButton variant="outline" disabled={mutation.isPending} onClick={pause}>
                  {t('pause')}
                </PillButton>
                {cheaperPlan ? (
                  <PillButton
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={chooseCheaper}
                  >
                    {t('cheaperPlan', { plan: cheaperPlan.name })}
                  </PillButton>
                ) : null}
                <PillButton variant="outline" disabled={mutation.isPending} onClick={cancel}>
                  {t('confirmCancel')}
                </PillButton>
                <PillButton variant="outline" onClick={() => setRetention(false)}>
                  {t('keepSubscription')}
                </PillButton>
              </div>
            </section>
          )}
        </>
      ) : null}
      {testMode && subscription.provider === 'fake' ? (
        <details className={styles.notice}>
          <summary>{t('demoTools')}</summary>
          <div className="content-actions">
            <PillButton variant="outline" disabled={mutation.isPending} onClick={renewSuccess}>
              {t('renewalSuccess')}
            </PillButton>
            <PillButton variant="outline" disabled={mutation.isPending} onClick={renewFailure}>
              {t('renewalFailure')}
            </PillButton>
          </div>
        </details>
      ) : null}
      {mutation.isPending ? (
        <p role="status">{t('loading')}</p>
      ) : mutation.isSuccess ? (
        <p role="status">{t('saved')}</p>
      ) : null}
      {mutation.isError ? <p role="alert">{t('error')}</p> : null}
    </>
  );
}

function DemoPaymentControls({ id }: { id: number }) {
  const t = useTranslations('payments');
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: (status: 'succeeded' | 'refunded') =>
      postPaymentAction('simulate', { paymentId: id, status, eventId: `demo-${id}-${status}` }),
    onSuccess: () => router.refresh(),
  });
  const refund = () => mutation.mutate('refunded');
  const replay = () => mutation.mutate('succeeded');
  return (
    <div className="content-actions">
      <PillButton variant="outline" disabled={mutation.isPending} onClick={refund}>
        {t('demoRefund')}
      </PillButton>
      <PillButton variant="outline" disabled={mutation.isPending} onClick={replay}>
        {t('demoReplay')}
      </PillButton>
      {mutation.isError ? <p role="alert">{t('error')}</p> : null}
    </div>
  );
}

function RedeemGift() {
  const t = useTranslations('payments');
  const router = useRouter();
  const [code, setCode] = useState('');
  const mutation = useMutation({
    mutationFn: () => postPaymentAction('redeem-gift', { code }),
    onSuccess: () => {
      setCode('');
      router.refresh();
    },
  });
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <h2>{t('redeemGift')}</h2>
      <label>
        {t('giftCode')}
        <input
          value={code}
          required
          maxLength={128}
          autoComplete="off"
          onChange={(event) => setCode(event.target.value)}
        />
      </label>
      <PillButton type="submit" disabled={mutation.isPending}>
        {t('redeem')}
      </PillButton>
      {mutation.isError ? (
        <p role="alert">{t('error')}</p>
      ) : mutation.isSuccess ? (
        <p role="status">{t('saved')}</p>
      ) : null}
    </form>
  );
}

export function Billing({
  data,
  locale,
  testMode,
  giftsEnabled,
}: {
  data: BillingData;
  locale: Locale;
  testMode: boolean;
  giftsEnabled: boolean;
}) {
  const t = useTranslations('payments');
  return (
    <div className={styles.panel}>
      <nav className="content-actions">
        <PillButton variant="outline" href={`/${locale}/vip`}>
          {t('backToPricing')}
        </PillButton>
        <PillButton variant="outline" href={`/${locale}/account/courses`}>
          {t('myCourses')}
        </PillButton>
      </nav>
      <h2>{t('currentPlan')}</h2>
      {!data.subscriptions.length ? (
        <p>{t('noSubscription')}</p>
      ) : (
        <ul className={styles.subscriptions}>
          {data.subscriptions.map((subscription) => (
            <li key={subscription.id}>
              <SubscriptionControls
                subscription={subscription}
                plans={data.plans}
                locale={locale}
                testMode={testMode}
                timezone={data.timezone}
              />
            </li>
          ))}
        </ul>
      )}
      <h2>{t('history')}</h2>
      {!data.payments.length ? (
        <p>{t('emptyHistory')}</p>
      ) : (
        <ul className={styles.history}>
          {data.payments.map((payment) => (
            <li key={payment.id}>
              <p>{t('paymentNumber', { id: payment.id })}</p>
              <time dateTime={payment.createdAt}>
                {formatPaymentDate(payment.createdAt, locale, data.timezone)}
              </time>
              <p>
                {formatMoney(payment.amount, payment.currency, locale)} ·{' '}
                <PaymentStatus status={payment.status} />
              </p>
              {payment.status === 'succeeded' || payment.status === 'refunded' ? (
                <PillButton href={`/api/payments/receipt/${payment.id}`} variant="outline">
                  {t('receipt')}
                </PillButton>
              ) : null}
              {testMode && payment.provider === 'fake' && payment.status === 'succeeded' ? (
                <DemoPaymentControls id={payment.id} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <nav className="content-actions">
        {data.page > 1 ? (
          <PillButton variant="outline" href={`/${locale}/account/billing?page=${data.page - 1}`}>
            {t('previous')}
          </PillButton>
        ) : null}
        {data.hasNextPage ? (
          <PillButton variant="outline" href={`/${locale}/account/billing?page=${data.page + 1}`}>
            {t('next')}
          </PillButton>
        ) : null}
      </nav>
      {giftsEnabled ? (
        <>
          {data.gifts.length ? (
            <section>
              <h2>{t('giftCodes')}</h2>
              <ul className={styles.history}>
                {data.gifts
                  .filter((gift) => !gift.revoked)
                  .map((gift) => (
                    <li key={gift.id}>
                      <code>{gift.code}</code>
                      <p>{gift.redeemedAt ? t('redeemedGift') : t('pendingGift')}</p>
                    </li>
                  ))}
              </ul>
            </section>
          ) : null}
          <RedeemGift />
        </>
      ) : null}
    </div>
  );
}
