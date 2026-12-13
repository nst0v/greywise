'use client';

import { useMutation } from '@tanstack/react-query';
import { ArrowUpRight, LocateFixed } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Checkbox, Input, Switch, Textarea } from '@/components/ui/overlays';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';
import { portal } from '@/config/portal';

import ui from './account.module.css';
import { accountRequest } from './api';
import { RequestFeedback } from './feedback';
import { Interests } from './interests';
import { NicknameField } from './nickname-field';
import { LocalePreferences } from './preferences';

import type { AccountProps } from './account-settings';
import type { Currency, Locale } from '@/i18n/config';
import type { FormEvent, ReactNode } from 'react';

// Each section owns its form and sends only its fields. Inactive sections keep their drafts.
function SaveForm({
  hidden,
  values,
  redirectTo,
  children,
}: {
  hidden: boolean;
  values: () => Record<string, unknown>;
  redirectTo?: string;
  children: ReactNode;
}) {
  const t = useTranslations('auth');
  const router = useRouter();
  const save = useMutation({
    mutationFn: (input: Record<string, unknown>) => accountRequest('/api/account/profile', input),
    onSuccess: () => {
      if (redirectTo) window.location.assign(redirectTo);
      else router.refresh();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!save.isPending) save.mutate(values());
  }
  return (
    <div hidden={hidden}>
      <form
        className={ui.column}
        onSubmit={submit}
        onChange={() => {
          if (!save.isPending) save.reset();
        }}
        aria-busy={save.isPending}
      >
        {children}
        <div className={ui.save}>
          <PillButton type="submit" disabled={save.isPending}>
            {save.isPending ? t('pending') : t('save')}
          </PillButton>
          <RequestFeedback error={save.error} success={save.isSuccess} />
        </div>
      </form>
    </div>
  );
}

export function ProfileForms({ locale, settings, active }: AccountProps & { active: string }) {
  const t = useTranslations('auth');
  const safety = useTranslations('safety');
  const { user, badges } = settings;
  const [nickname, setNickname] = useState(user.nickname);
  const fans = isEnabled('fans');
  const [bio, setBio] = useState(user.bio);
  const [language, setLanguage] = useState<Locale>(user.locale);
  const [currency, setCurrency] = useState<Currency>(user.currency);
  const [timezone, setTimezone] = useState(user.timezone);
  const [interests, setInterests] = useState<string[]>(user.interests);
  const [pinned, setPinned] = useState(user.pinnedBadges);
  const [privacy, setPrivacy] = useState(user.privacy);
  const [adult, setAdult] = useState(Boolean(user.adultConfirmedAt));
  const destination =
    language !== locale && language !== user.locale
      ? '/' + language + '/account?tab=preferences'
      : undefined;
  const [city, setCity] = useState(user.city);
  const [zoneError, setZoneError] = useState(false);
  const options = [
    ['publicProfile', t('publicProfile')],
    ['showBadges', t('showBadges')],
    ['showUploads', t('showUploads')],
    ['showCity', t('showCity')],
    ['hideActivity', safety('hideActivity')],
  ] as const;
  return (
    <>
      <SaveForm hidden={active !== 'profile'} values={() => ({ nickname, bio, city })}>
        <div className={ui.nickname}>
          <NicknameField value={nickname} onChange={setNickname} initialNickname={user.nickname} />
        </div>
        <Input
          label={t('city')}
          name="city"
          maxLength={100}
          autoComplete="address-level2"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <div>
          <Textarea
            label={t('bio')}
            name="bio"
            maxLength={280}
            value={bio}
            rows={3}
            onChange={(e) => setBio(e.target.value)}
          />
          <p className={ui.counter}>{t('bioCount', { count: bio.length })}</p>
        </div>
      </SaveForm>
      <SaveForm hidden={active !== 'privacy'} values={() => ({ privacy, adultConfirmed: adult })}>
        <div className={ui.switches}>
          {options.map(([key, label]) => (
            <Switch
              key={key}
              name={key}
              label={label}
              checked={privacy[key]}
              onCheckedChange={(value) => setPrivacy({ ...privacy, [key]: value })}
            />
          ))}
          <Switch
            name="adultConfirmed"
            checked={adult}
            onCheckedChange={setAdult}
            label={t('adultConsent', { age: portal.adultAge })}
          />
        </div>
      </SaveForm>
      <SaveForm
        hidden={active !== 'preferences'}
        values={() => ({ locale: language, currency, timezone, interests })}
        redirectTo={destination}
      >
        <div className={ui.region}>
          <LocalePreferences
            locale={language}
            currency={currency}
            onLocale={setLanguage}
            onCurrency={setCurrency}
          />
        </div>
        <div>
          <Input
            label={t('timezone')}
            name="timezone"
            autoComplete="off"
            required
            value={timezone}
            onChange={(e) => {
              setTimezone(e.target.value);
              setZoneError(false);
            }}
            error={zoneError ? t('unknownZone') : undefined}
            onBlur={() => {
              try {
                new Intl.DateTimeFormat(locale, { timeZone: timezone }).resolvedOptions();
                setZoneError(false);
              } catch {
                setZoneError(true);
              }
            }}
          />
          <button
            className={ui.link}
            type="button"
            onClick={() => {
              setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
              setZoneError(false);
            }}
          >
            <LocateFixed size={16} aria-hidden />
            <span className="hover-underline">{t('useTimezone')}</span>
          </button>
        </div>
        <div className={ui.interests}>
          <Interests value={interests} onChange={setInterests} />
        </div>
      </SaveForm>
      <div hidden={active !== 'badges'}>
        <SaveForm hidden={!badges.length} values={() => ({ pinnedBadges: pinned })}>
          <div className={ui.group}>
            <p>{t('pinnedBadgesHint')}</p>
            <p className={ui.hint} role="status">
              {t('pinCount', { count: pinned.length })}
            </p>
            {badges.map((badge) => (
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
            ))}
          </div>
        </SaveForm>
        {!badges.length && <p>{t('noBadges')}</p>}
        {fans && (
          <NextLink className={ui.link} href={`/${locale}/fans/badges`}>
            <span className="hover-underline">{t('badgeLink')}</span>
            <ArrowUpRight aria-hidden size={18} />
          </NextLink>
        )}
      </div>
    </>
  );
}
