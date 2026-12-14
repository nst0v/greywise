'use client';

import { useMutation } from '@tanstack/react-query';
import { Send } from 'lucide-react';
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
const groups = ['community', 'news', 'purchases'] as const;
const groupFor: Record<(typeof notificationTypes)[number], (typeof groups)[number]> = {
  reply: 'community',
  mention: 'community',
  reaction: 'community',
  threadActivity: 'community',
  badge: 'community',
  moderation: 'community',
  upload: 'community',
  contest: 'community',
  release: 'news',
  event: 'news',
  eventReminder: 'news',
  announcement: 'news',
  video: 'news',
  post: 'news',
  digest: 'news',
  course: 'purchases',
  subscription: 'purchases',
  order: 'purchases',
  merchReminder: 'purchases',
  renewal: 'purchases',
  dunning: 'purchases',
};
const sections = groups.map((group) => ({
  group,
  options: communityOptions(notificationTypes.filter((type) => groupFor[type] === group)),
}));
const channels = communityOptions(notificationChannels);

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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save.mutate({
      matrix,
      quietFrom: data.get('quietFrom'),
      quietTo: data.get('quietTo'),
    });
  }
  return (
    <section className={styles.section} aria-labelledby="notification-settings-heading">
      <h2 id="notification-settings-heading">{copy.settings}</h2>
      <p className={styles.hint}>{copy.preferencesHint}</p>
      <form
        className={styles.form}
        onSubmit={submit}
        onChange={save.reset}
        aria-busy={save.isPending}
      >
        {sections.map(({ group, options }) => (
          <table className={styles.matrix} key={group} aria-label={copy[group]}>
            <thead>
              <tr>
                <th scope="col">{copy[group]}</th>
                {channels.map(({ value, label }) => (
                  <th scope="col" key={value} abbr={label[locale]}>
                    {value === 'inApp'
                      ? copy.portal
                      : value === 'email'
                        ? copy.mail
                        : label[locale]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {options.map((option) => (
                <tr key={option.value}>
                  <th scope="row">{option.label[locale]}</th>
                  {channels.map((channel) => {
                    const cell = matrix.find(
                      (row) => row.type === option.value && row.channel === channel.value,
                    );
                    return (
                      <td key={channel.value}>
                        <label>
                          <input
                            type="checkbox"
                            aria-label={`${option.label[locale]} · ${channel.label[locale]}`}
                            checked={cell?.enabled ?? false}
                            disabled={save.isPending}
                            onChange={(event) =>
                              setMatrix(
                                matrix.map((row) =>
                                  row === cell ? { ...row, enabled: event.target.checked } : row,
                                ),
                              )
                            }
                          />
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        <fieldset className={styles.quiet} disabled={save.isPending}>
          <legend>{copy.quiet}</legend>
          <Input type="time" name="quietFrom" label={copy.from} defaultValue={initial.quietFrom} />
          <Input type="time" name="quietTo" label={copy.to} defaultValue={initial.quietTo} />
        </fieldset>
        <div className={styles.actions}>
          <PillButton type="submit" disabled={save.isPending}>
            {save.isPending ? copy.pending : copy.save}
          </PillButton>
          {save.isError && <p role="alert">{copy.error}</p>}
          {save.isSuccess && <p role="status">{copy.saved}</p>}
        </div>
      </form>
      <button
        className={styles.telegram}
        type="button"
        disabled={telegram.isPending}
        onClick={() => telegram.mutate()}
      >
        <Send size={17} aria-hidden="true" />
        <span className="hover-underline">{telegram.isPending ? copy.pending : copy.telegram}</span>
      </button>
      {telegram.isError && <p role="alert">{copy.error}</p>}
      {telegram.data && (
        <div className={styles.actions}>
          <PillButton href={telegram.data.url}>{copy.telegramOpen}</PillButton>
          <p className={styles.hint}>{copy.telegramHint}</p>
        </div>
      )}
    </section>
  );
}
