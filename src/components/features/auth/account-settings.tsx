'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Checkbox, Input, Textarea } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';
import { portal } from '@/config/portal';

import { accountRequest } from './api';
import styles from './auth.module.css';
import { AvatarEditor } from './avatar-editor';
import { RequestFeedback } from './feedback';
import { NicknameField } from './nickname-field';
import { Interests, LocalePreferences } from './preferences';
import { TelegramLogin } from './telegram';

import type { Currency, Locale } from '@/i18n/config';
import type { getAccountSettings } from '@/modules/account/profile';
import type { FormEvent } from 'react';

type Settings = Awaited<ReturnType<typeof getAccountSettings>>;

export function AccountSettings({
  locale,
  settings,
  challenge,
}: {
  locale: Locale;
  settings: Settings;
  challenge?: string;
}) {
  const t = useTranslations('auth');
  const safety = useTranslations('safety');
  const hideActivityLabel = safety('hideActivity');
  const format = useFormatter();
  const router = useRouter();
  const [nickname, setNickname] = useState(settings.user.nickname);
  const [language, setLanguage] = useState<Locale>(settings.user.locale);
  const [currency, setCurrency] = useState<Currency>(settings.user.currency);
  const [interests, setInterests] = useState<string[]>(settings.user.interests);
  const [pinned, setPinned] = useState(settings.user.pinnedBadges);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      accountRequest('/api/account/profile', {
        ...data,
        nickname,
        locale: language,
        currency,
        interests,
        pinnedBadges: pinned,
      }),
    onSuccess: () => {
      if (language !== locale) window.location.assign(`/${language}/account`);
      else router.refresh();
    },
  });
  const action = useMutation({
    mutationFn: ({ name, data = {} }: { name: string; data?: Record<string, unknown> }) =>
      accountRequest(`/api/account/${name}`, { ...data, locale }),
    onSuccess: (_result, { name }) => {
      if (name === 'delete') window.location.assign(`/${locale}/auth/login`);
      else router.refresh();
    },
  });
  const logout = useMutation({
    mutationFn: () => accountRequest('/api/auth/logout', { locale }),
    onSuccess: () => window.location.assign(`/${locale}`),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate({
      bio: form.get('bio'),
      city: form.get('city'),
      timezone: form.get('timezone'),
      privacy: {
        publicProfile: form.get('publicProfile') === 'on',
        hideActivity: form.get('hideActivity') === 'on',
        showBadges: form.get('showBadges') === 'on',
        showUploads: form.get('showUploads') === 'on',
        showCity: form.get('showCity') === 'on',
      },
      notificationPreferences: {
        email: form.get('emailNotifications') === 'on',
        telegram: form.get('telegramNotifications') === 'on',
      },
      adultConfirmed: form.get('adultConfirmed') === 'on',
    });
  }
  const methods = Object.values(settings.providers).filter(Boolean).length;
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
    <>
      <h1>{t('accountTitle')}</h1>
      <a className={styles.link} href="#notifications">
        {t('notificationLink')}
      </a>
      {settings.user.privacy.publicProfile && (
        <a
          className={styles.link}
          href={`/${locale}/fans/${encodeURIComponent(settings.user.nickname)}`}
        >
          {t('viewProfile')}
        </a>
      )}
      <section className={styles.section}>
        <h2>{t('avatar')}</h2>
        <AvatarEditor locale={locale} />
      </section>
      <form className={styles.form} onSubmit={submit} aria-busy={save.isPending}>
        <section className={styles.section} aria-labelledby="profile-title">
          <h2 id="profile-title">{t('profileTitle')}</h2>
          <NicknameField value={nickname} onChange={setNickname} />
          <Textarea label={t('bio')} name="bio" maxLength={280} defaultValue={settings.user.bio} />
          <Input
            label={t('city')}
            name="city"
            maxLength={100}
            autoComplete="address-level2"
            defaultValue={settings.user.city}
          />
          <LocalePreferences
            locale={language}
            currency={currency}
            onLocale={setLanguage}
            onCurrency={setCurrency}
          />
          <Input
            label={t('timezone')}
            name="timezone"
            autoComplete="off"
            required
            defaultValue={settings.user.timezone}
          />
          <Interests value={interests} onChange={setInterests} />
        </section>
        <fieldset className={styles.section}>
          <legend>{t('pinnedBadges')}</legend>
          <p className={styles.hint}>{t('pinnedBadgesHint')}</p>
          {settings.badges.length ? (
            settings.badges.map((badge) => (
              <Checkbox
                key={badge.id}
                label={badge.title}
                checked={pinned.includes(badge.id)}
                disabled={pinned.length >= 3 && !pinned.includes(badge.id)}
                onCheckedChange={(checked) =>
                  setPinned(
                    checked === true
                      ? [...pinned, badge.id]
                      : pinned.filter((id) => id !== badge.id),
                  )
                }
              />
            ))
          ) : (
            <p>{t('noBadges')}</p>
          )}
        </fieldset>
        <fieldset className={styles.section}>
          <legend>{t('privacyTitle')}</legend>
          <Checkbox
            name="hideActivity"
            defaultChecked={settings.user.privacy.hideActivity}
            label={hideActivityLabel}
          />
          <Checkbox
            name="publicProfile"
            defaultChecked={settings.user.privacy.publicProfile}
            label={t('publicProfile')}
          />
          <Checkbox
            name="showBadges"
            defaultChecked={settings.user.privacy.showBadges}
            label={t('showBadges')}
          />
          <Checkbox
            name="showUploads"
            defaultChecked={settings.user.privacy.showUploads}
            label={t('showUploads')}
          />
          <Checkbox
            name="showCity"
            defaultChecked={settings.user.privacy.showCity}
            label={t('showCity')}
          />
          <Checkbox
            name="adultConfirmed"
            defaultChecked={Boolean(settings.user.adultConfirmedAt)}
            label={t('adultConsent', { age: portal.adultAge })}
          />
        </fieldset>
        <fieldset className={styles.section} id="notifications">
          <legend>{t('notificationsTitle')}</legend>
          <Checkbox
            name="emailNotifications"
            defaultChecked={settings.user.notificationPreferences.email}
            label={t('emailNotifications')}
          />
          <Checkbox
            name="telegramNotifications"
            defaultChecked={settings.user.notificationPreferences.telegram}
            label={t('telegramNotifications')}
          />
        </fieldset>
        <RequestFeedback error={save.error} success={save.isSuccess} />
        <PillButton type="submit" disabled={save.isPending}>
          {save.isPending ? t('pending') : t('save')}
        </PillButton>
      </form>
      <section className={styles.section} aria-labelledby="accounts-title">
        <h2 id="accounts-title">{t('connectedAccounts')}</h2>
        <p className={styles.hint}>{t('lastMethodHint')}</p>
        <ul className={styles.list}>
          {providers.map(([id, name]) => (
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
      <section className={styles.section} aria-labelledby="sessions-title">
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
        <PillButton variant="outline" disabled={logout.isPending} onClick={() => logout.mutate()}>
          {t('logout')}
        </PillButton>
      </section>
      <section className={styles.section} aria-labelledby="data-title">
        <h2 id="data-title">{t('dataTitle')}</h2>
        <p>{t('exportHint')}</p>
        <PillButton variant="outline" disabled={action.isPending} onClick={exportData}>
          {t('export')}
        </PillButton>
        {action.isSuccess && action.variables.name === 'export' && (
          <p role="status">{t('exportRequested')}</p>
        )}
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
        <RequestFeedback
          error={action.error ?? logout.error}
          success={action.isSuccess && action.variables.name !== 'export'}
        />
      </section>
    </>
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
    <form className={styles.form} onSubmit={submit} aria-busy={mutation.isPending}>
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
