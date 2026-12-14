'use client';

import { useMutation } from '@tanstack/react-query';
import { BellPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Dialog, Input, Select } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

import { postShopAction } from './api';
import styles from './shop.module.css';

import type { Locale } from '@/i18n/config';

export function Interest({
  productId,
  sku,
  locale,
  label,
  tileTitle,
}: {
  productId: number;
  sku?: string;
  locale: Locale;
  label?: string;
  tileTitle?: string;
}) {
  const t = useTranslations('shop');
  const [channel, setChannel] = useState('email');
  const mutation = useMutation({
    mutationFn: (form: FormData) =>
      postShopAction('interest', {
        productId,
        ...(sku ? { sku } : {}),
        locale,
        channel,
        ...(channel === 'email' ? { email: String(form.get('email') ?? '') } : {}),
        consent: form.get('consent') === 'on',
      }),
  });
  const channels = [
    { value: 'email', label: t('emailChannel') },
    { value: 'telegram', label: t('telegramChannel') },
  ];
  return (
    <Dialog
      trigger={
        tileTitle ? (
          <button
            type="button"
            className={styles.reminder}
            aria-label={t('remindAbout', { title: tileTitle })}
            title={t('notify')}
          >
            <BellPlus size={20} strokeWidth={1.6} aria-hidden="true" />
          </button>
        ) : (
          <PillButton variant="outline">{label ?? t('notify')}</PillButton>
        )
      }
      title={t('interestTitle')}
      description={tileTitle ? `${tileTitle}. ${t('interestBody')}` : t('interestBody')}
      closeLabel={t('close')}
    >
      {mutation.isSuccess ? (
        <p role="status">{t('interestSaved')}</p>
      ) : (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(new FormData(event.currentTarget));
          }}
        >
          <Select
            label={t('channel')}
            value={channel}
            onValueChange={setChannel}
            items={channels}
          />
          {channel === 'email' ? (
            <Input
              label={t('email')}
              name="email"
              type="email"
              maxLength={254}
              required
              autoComplete="email"
            />
          ) : (
            <>
              <p>{t('telegramHint')}</p>
              <PillButton href={`/${locale}/account`} variant="outline">
                {t('telegramConnect')}
              </PillButton>
            </>
          )}
          <label className={styles.check}>
            <input name="consent" type="checkbox" required />
            <span>{t('interestConsent')}</span>
          </label>
          <PillButton type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? t('loading') : t('send')}
          </PillButton>
          {mutation.isError ? <p role="alert">{t('interestFailed')}</p> : null}
        </form>
      )}
    </Dialog>
  );
}
