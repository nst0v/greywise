'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';

import { Input } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';
import {
  communityOptions,
  notificationChannels,
  notificationTypes,
} from '@/modules/schema/community-constants';

import { notificationRequest } from './center';
import { notificationUiCopy } from './copy';
import styles from './notifications.module.css';

import type { Locale } from '@/i18n/config';
import type { getNotificationPreferences } from '@/modules/notifications/preferences';
import type { FormEvent } from 'react';

type Preferences = Awaited<ReturnType<typeof getNotificationPreferences>>;
const linkSchema = z.object({ url: z.url(), expiresAt: z.string() });
export function NotificationPreferences({
  locale,
  initial,
}: {
  locale: Locale;
  initial: Preferences;
}) {
  const copy = notificationUiCopy(locale);
  const [matrix, setMatrix] = useState(initial.matrix);
  const save = useMutation({
    mutationFn: (data: unknown) => notificationRequest('preferences', data),
  });
  const telegram = useMutation({
    mutationFn: async () => linkSchema.parse(await notificationRequest('telegram-link', {})),
  });
  const typeOptions = communityOptions(notificationTypes);
  const channelOptions = communityOptions(notificationChannels);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save.mutate({
      matrix,
      timezone: data.get('timezone'),
      quietFrom: data.get('quietFrom'),
      quietTo: data.get('quietTo'),
    });
  }
  return (
    <section className={styles.section} aria-labelledby="notification-settings-heading">
      <h2 id="notification-settings-heading">{copy.settings}</h2>
      <p>{copy.preferencesHint}</p>
      <form className={styles.section} onSubmit={submit} aria-busy={save.isPending}>
        <div className={styles.matrix}>
          <table>
            <thead>
              <tr>
                <th scope="col">{copy.title}</th>
                {channelOptions.map((option) => (
                  <th scope="col" key={option.value}>
                    {option.label[locale]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {typeOptions.map((option) => (
                <tr key={option.value}>
                  <th scope="row">{option.label[locale]}</th>
                  {notificationChannels.map((channel) => (
                    <td key={channel}>
                      <label>
                        <input
                          type="checkbox"
                          aria-label={`${option.label[locale]} · ${channelOptions.find((value) => value.value === channel)?.label[locale]}`}
                          checked={
                            matrix.find(
                              (row) => row.type === option.value && row.channel === channel,
                            )?.enabled ?? false
                          }
                          onChange={(event) =>
                            setMatrix(
                              matrix.map((row) =>
                                row.type === option.value && row.channel === channel
                                  ? { ...row, enabled: event.target.checked }
                                  : row,
                              ),
                            )
                          }
                        />
                      </label>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <fieldset className={styles.section}>
          <legend>{copy.quiet}</legend>
          <Input type="time" name="quietFrom" label={copy.from} defaultValue={initial.quietFrom} />
          <Input type="time" name="quietTo" label={copy.to} defaultValue={initial.quietTo} />
          <Input
            name="timezone"
            label={copy.timezone}
            required
            maxLength={100}
            defaultValue={initial.timezone}
          />
        </fieldset>
        <PillButton type="submit" disabled={save.isPending}>
          {save.isPending ? copy.pending : copy.save}
        </PillButton>
        {save.isError && <p role="alert">{copy.error}</p>}
        {save.isSuccess && <p role="status">{copy.saved}</p>}
      </form>
      <PillButton variant="outline" disabled={telegram.isPending} onClick={() => telegram.mutate()}>
        {telegram.isPending ? copy.pending : copy.telegram}
      </PillButton>
      {telegram.isError && <p role="alert">{copy.error}</p>}
      {telegram.data && (
        <div className={styles.actions}>
          <PillButton href={telegram.data.url}>{copy.telegramOpen}</PillButton>
          <p>{copy.telegramHint}</p>
        </div>
      )}
    </section>
  );
}
