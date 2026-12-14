'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { Input, Textarea } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';
import { communityOptions, notificationChannels } from '@/modules/schema/community-constants';

import { notificationRequest } from './center';
import { notificationUiCopy } from './copy';
import styles from './notifications.module.css';

import type { Locale } from '@/i18n/config';
import type { FormEvent } from 'react';

export function NotificationComposer({ locale }: { locale: Locale }) {
  const copy = notificationUiCopy(locale);
  const [preview, setPreview] = useState<{
    ru: { title: string; body: string };
    uk: { title: string; body: string };
  } | null>(null);
  const [audience, setAudience] = useState('all');
  const mutation = useMutation({
    mutationFn: (data: unknown) => notificationRequest('announcement-schedule', data),
  });
  const audienceOptions = communityOptions(['all', 'vip', 'thread', 'city']);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(
      event.currentTarget,
      event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null,
    );
    const data = {
      ru: { title: String(form.get('titleRu')), body: String(form.get('bodyRu')) },
      uk: { title: String(form.get('titleUk')), body: String(form.get('bodyUk')) },
      startsAt: new Date(String(form.get('startsAt'))).toISOString(),
      audience,
      ...(audience === 'city' ? { city: String(form.get('city')) } : {}),
      ...(audience === 'thread' ? { thread: Number(form.get('thread')) } : {}),
      channels: notificationChannels.filter((channel) => form.get(channel) === 'on'),
    };
    if (form.get('intent') === 'preview') {
      setPreview(data);
      return;
    }
    mutation.mutate(data);
  }
  return (
    <section className={styles.section} aria-labelledby="notification-compose-heading">
      <h2 id="notification-compose-heading">{copy.compose}</h2>
      <p className={styles.hint}>{copy.composeHint}</p>
      <form className={styles.form} onSubmit={submit} aria-busy={mutation.isPending}>
        <Input name="titleRu" label={copy.titleRu} lang="ru" required maxLength={200} />
        <Textarea name="bodyRu" label={copy.bodyRu} lang="ru" required maxLength={4000} />
        <Input name="titleUk" label={copy.titleUk} lang="uk" required maxLength={200} />
        <Textarea name="bodyUk" label={copy.bodyUk} lang="uk" required maxLength={4000} />
        <div className={styles.schedule}>
          <Input name="startsAt" type="datetime-local" label={copy.schedule} required />
          <label className="brand-field">
            {copy.audience}
            <select
              className="brand-input"
              value={audience}
              onChange={(event) => setAudience(event.target.value)}
            >
              {audienceOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label[locale]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {audience === 'city' && <Input name="city" label={copy.city} maxLength={100} required />}
        {audience === 'thread' && (
          <Input name="thread" type="number" min={1} label={copy.thread} required />
        )}
        <fieldset className={styles.channels}>
          <legend>{copy.channels}</legend>
          {communityOptions(notificationChannels).map((option) => (
            <label key={option.value}>
              <input
                name={option.value}
                type="checkbox"
                defaultChecked={option.value === 'inApp'}
              />{' '}
              {option.label[locale]}
            </label>
          ))}
        </fieldset>
        <div className={styles.actions}>
          <PillButton type="submit" name="intent" value="preview" variant="outline">
            {copy.preview}
          </PillButton>
          <PillButton type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? copy.pending : copy.send}
          </PillButton>
        </div>
        {mutation.isError && <p role="alert">{copy.error}</p>}
        {mutation.isSuccess && <p role="status">{copy.scheduled}</p>}
      </form>
      {preview && (
        <div aria-live="polite">
          <article className={styles.preview} lang="ru">
            <h3>{copy.previewRu}</h3>
            <strong>{preview.ru.title}</strong>
            <p>{preview.ru.body}</p>
          </article>
          <article className={styles.preview} lang="uk">
            <h3>{copy.previewUk}</h3>
            <strong>{preview.uk.title}</strong>
            <p>{preview.uk.body}</p>
          </article>
        </div>
      )}
    </section>
  );
}
