'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Checkbox, Input } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';

import ui from './account.module.css';
import { accountRequest } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';
import { TelegramLogin } from './telegram';

import type { AccountProps } from './account-settings';
import type { Locale } from '@/i18n/config';
import type { FormEvent } from 'react';

export function AccountAccess({
  locale,
  settings,
  challenge,
  dataOnly,
}: AccountProps & { dataOnly: boolean }) {
  const t = useTranslations('auth');
  const format = useFormatter();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const action = useMutation({
    mutationFn: ({ name, data = {} }: { name: string; data?: Record<string, unknown> }) =>
      accountRequest(`/api/account/${name}`, { ...data, locale }),
    onSuccess: (_result, { name }) => {
      if (name === 'delete') window.location.assign(`/${locale}/auth/login`);
      else router.refresh();
    },
  });
  const methods = Object.values(settings.providers).filter(Boolean).length;
  const showVk = isEnabled('authVk') || settings.providers.vk;
  const providers = [
    ['email', t('providerEmail')],
    ['telegram', t('providerTelegram')],
    ['vk', t('providerVk')],
  ] as const;
  const disconnect = (provider: string) =>
    action.mutate({ name: 'disconnect', data: { provider } });
  const logoutOthers = () => action.mutate({ name: 'logout-others' });
  const exportData = () => action.mutate({ name: 'export' });
  const deleteAccount = () => action.mutate({ name: 'delete' });

  return (
    <div className={ui.column}>
      {!dataOnly ? (
        <>
          <section className={ui.group} aria-labelledby="accounts-title">
            <h2 id="accounts-title">{t('connectedAccounts')}</h2>
            <p className={styles.hint}>{t('lastMethodHint')}</p>
            <ul className={styles.list}>
              {providers
                .filter(([id]) => id !== 'vk' || showVk)
                .map(([id, name]) => (
                  <li key={id}>
                    <div className={styles.actions}>
                      <span>{name}</span>
                      <span className={styles.hint}>
                        {settings.providers[id] ? t('connected') : t('disconnected')}
                      </span>
                      {settings.providers[id] && (
                        <PillButton
                          variant="outline"
                          disabled={methods <= 1 || action.isPending}
                          onClick={() => disconnect(id)}
                        >
                          {t('disconnect')}
                        </PillButton>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
            {!settings.providers.email && <ConnectEmail locale={locale} />}
            {(!settings.providers.telegram || !settings.providers.vk) && (
              <TelegramLogin locale={locale} link initialChallenge={challenge} />
            )}
          </section>
          <section className={ui.group} aria-labelledby="sessions-title">
            <h2 id="sessions-title">{t('sessionsTitle')}</h2>
            {settings.sessions.length ? (
              <ul className={styles.list}>
                {settings.sessions.map((session) => (
                  <li key={session.id}>
                    {session.current && <strong>{t('currentSession')}</strong>}
                    {session.createdAt && (
                      <p>
                        {t('sessionStarted', {
                          date: format.dateTime(new Date(session.createdAt), {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                            timeZone: settings.user.timezone,
                          }),
                        })}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t('noSessions')}</p>
            )}
            <PillButton variant="outline" disabled={action.isPending} onClick={logoutOthers}>
              {t('logoutOthers')}
            </PillButton>
          </section>
        </>
      ) : (
        <>
          <section className={ui.group}>
            <p>{t('exportHint')}</p>
            <PillButton variant="outline" disabled={action.isPending} onClick={exportData}>
              {t('export')}
            </PillButton>
            {action.isSuccess && action.variables.name === 'export' && (
              <p role="status">{t('exportRequested')}</p>
            )}
            <details
              className={ui.remove}
              onToggle={(event) => {
                if (!event.currentTarget.open) setConfirmDelete(false);
              }}
            >
              <summary>{t('removeAccount')}</summary>
              <p>{t('deleteHint')}</p>
              <Checkbox
                checked={confirmDelete}
                onCheckedChange={(checked) => setConfirmDelete(checked === true)}
                label={t('deleteConfirm')}
              />
              <PillButton
                variant="outline"
                disabled={!confirmDelete || action.isPending}
                onClick={deleteAccount}
              >
                {t('delete')}
              </PillButton>
            </details>
          </section>
        </>
      )}
      <RequestFeedback
        error={action.error}
        success={action.isSuccess && action.variables.name !== 'export'}
      />
    </div>
  );
}

function ConnectEmail({ locale }: { locale: Locale }) {
  const t = useTranslations('auth');
  const mutation = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      accountRequest('/api/auth/connect-email', { ...data, locale }),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    mutation.mutate({ email: data.get('email'), password: data.get('password') });
  }
  return (
    <form method="post" className={styles.form} onSubmit={submit} aria-busy={mutation.isPending}>
      <Input
        label={t('email')}
        type="email"
        name="email"
        autoComplete="email"
        required
        maxLength={254}
      />
      <Input
        label={t('password')}
        type="password"
        name="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={256}
        required
      />
      <PillButton type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? t('pending') : t('connectEmail')}
      </PillButton>
      {mutation.isSuccess && <p role="status">{t('checkInbox')}</p>}
      <RequestFeedback error={mutation.error} />
    </form>
  );
}
