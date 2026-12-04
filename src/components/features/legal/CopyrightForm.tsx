'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { z } from 'zod';

import { Checkbox, Input, Select, Textarea } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

import styles from './legal.module.css';

import type { Locale } from '@/i18n/config';

const noticeKind = 'notice';
const counterKind = 'counter';

export function CopyrightForm({ locale, enabled }: { locale: Locale; enabled: boolean }) {
  const t = useTranslations('legal.copyrightForm');
  const [kind, setKind] = useState('notice');
  const submit = useMutation({
    mutationFn: async (input: Record<string, unknown>) => {
      const response = await fetch('/api/legal/copyright', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) throw new Error('request_failed');
      const result = z
        .object({ reference: z.uuid() })
        .safeParse((await response.json()) as unknown);
      if (!result.success) throw new Error('invalid_response');
      return result.data;
    },
  });
  return (
    <section className={styles.formSection} aria-labelledby="copyright-form-title">
      <h2 id="copyright-form-title">{t('title')}</h2>
      {!enabled ? (
        <p>{t('disabled')}</p>
      ) : (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            submit.mutate({
              kind,
              locale,
              originalReference: kind === 'counter' ? form.get('originalReference') : undefined,
              claimant: form.get('claimant'),
              email: form.get('email'),
              contentUrl: form.get('contentUrl'),
              work: form.get('work'),
              explanation: form.get('explanation'),
              signature: form.get('signature'),
              truthful: form.get('truthful') === 'on',
            });
          }}
        >
          <Select
            label={t('kind')}
            value={kind}
            onValueChange={setKind}
            items={[
              { value: noticeKind, label: t('notice') },
              { value: counterKind, label: t('counter') },
            ]}
          />
          {kind === 'counter' && (
            <Input label={t('reference')} name="originalReference" required maxLength={36} />
          )}
          <Input
            label={t('name')}
            name="claimant"
            autoComplete="name"
            required
            minLength={2}
            maxLength={160}
          />
          <Input
            label={t('email')}
            name="email"
            autoComplete="email"
            type="email"
            required
            maxLength={254}
          />
          <Input label={t('url')} name="contentUrl" type="url" required maxLength={2000} />
          <Textarea label={t('work')} name="work" required minLength={10} maxLength={4000} />
          <Textarea
            label={t('explanation')}
            name="explanation"
            required
            minLength={10}
            maxLength={4000}
          />
          <Input label={t('signature')} name="signature" required minLength={2} maxLength={160} />
          <Checkbox label={t('truth')} name="truthful" required />
          <PillButton type="submit" disabled={submit.isPending}>
            {submit.isPending ? t('sending') : t('submit')}
          </PillButton>
          <p className={styles.feedback} role={submit.isError ? 'alert' : 'status'}>
            {submit.isError
              ? t('error')
              : submit.data
                ? t('success', { reference: submit.data.reference })
                : null}
          </p>
        </form>
      )}
    </section>
  );
}
