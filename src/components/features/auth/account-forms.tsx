'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Input, Select, Switch, Textarea } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';
import { portal } from '@/config/portal';
import { birthDateSchema, hasReachedAge } from '@/modules/account/personal-data';

import { AccountAwards } from './account-awards';
import ui from './account.module.css';
import { accountRequest } from './api';
import { RequestFeedback } from './feedback';
import { Interests } from './interests';
import { NicknameField } from './nickname-field';
import { LocalePreferences } from './preferences';
import { SocialFields } from './social-badges';
import { VisibilityCheck, type ChangeVisibility } from './visibility-check';

import type { AccountProps } from './account-settings';
import type { Currency, Locale } from '@/i18n/config';
import type { FormEvent, ReactNode } from 'react';

// Each section owns its form and sends only its fields. Inactive sections keep their drafts.
function SaveForm({
  hidden,
  values,
  redirectTo,
  onSaved,
  children,
}: {
  hidden: boolean;
  values: () => Record<string, unknown>;
  redirectTo?: string;
  onSaved?: () => void;
  children: ReactNode;
}) {
  const t = useTranslations('auth');
  const router = useRouter();
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (input: Record<string, unknown>) => accountRequest('/api/account/profile', input),
    onSuccess: (_, input) => {
      if ('instagram' in input || 'telegramHandle' in input)
        void client.invalidateQueries({ queryKey: ['badges', 'state'] });
      if (redirectTo) window.location.assign(redirectTo);
      else router.refresh();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!save.isPending) save.mutate(values(), { onSuccess: onSaved });
  }
  return (
    <div hidden={hidden}>
      <form
        method="post"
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
  const { user } = settings;
  const [nickname, setNickname] = useState(user.nickname);
  const [birthDate, setBirthDate] = useState(user.birthDate);
  const [handles, setHandles] = useState({
    instagram: user.instagram,
    telegramHandle: user.telegramHandle,
  });
  const [gender, setGender] = useState<string>(user.gender);
  const [visibility, setVisibility] = useState(user.visibility);
  const changeVisibility: ChangeVisibility = (field, checked) => {
    setVisibility((current) => ({ ...current, [field]: checked }));
  };
  function editBirthDate(value: string) {
    setBirthDate(value);
    changeVisibility('showBirthDate', false);
  }
  function editGender(value: string) {
    setGender(value);
    changeVisibility('showGender', false);
  }
  // A second save can happen before the refreshed server props arrive.
  const [saved, setSaved] = useState({ ...handles, gender, visibility });
  const visibilityChanges = {
    ...(visibility.showInstagram !== saved.visibility.showInstagram ||
    handles.instagram !== saved.instagram
      ? { showInstagram: visibility.showInstagram }
      : {}),
    ...(visibility.showTelegramHandle !== saved.visibility.showTelegramHandle ||
    handles.telegramHandle !== saved.telegramHandle
      ? { showTelegramHandle: visibility.showTelegramHandle }
      : {}),
    ...(visibility.showBirthDate !== saved.visibility.showBirthDate
      ? { showBirthDate: visibility.showBirthDate }
      : {}),
    ...(visibility.showGender !== saved.visibility.showGender
      ? { showGender: visibility.showGender }
      : {}),
  };
  const fans = isEnabled('fans');
  const [bio, setBio] = useState(user.bio);
  const [language, setLanguage] = useState<Locale>(user.locale);
  const [currency, setCurrency] = useState<Currency>(user.currency);
  const [interests, setInterests] = useState<string[]>(user.interests);
  const [privacy, setPrivacy] = useState(user.privacy);
  const [adult, setAdult] = useState(Boolean(user.adultConfirmedAt));
  const destination =
    language !== locale && language !== user.locale
      ? '/' + language + '/account?tab=preferences'
      : undefined;
  const [city, setCity] = useState(user.city);
  const genderItems = [
    { value: 'unspecified', label: t('genderUnspecified') },
    { value: 'male', label: t('genderMale') },
    { value: 'female', label: t('genderFemale') },
  ];
  const options = [
    ['publicProfile', t('publicProfile')],
    ['showBadges', t('showBadges')],
    ['showUploads', t('showUploads')],
    ['showCity', t('showCity')],
    ['hideActivity', safety('hideActivity')],
  ] as const;
  return (
    <>
      <SaveForm
        hidden={active !== 'profile'}
        onSaved={() => setSaved({ ...handles, gender, visibility })}
        values={() => ({
          nickname,
          ...(Object.keys(visibilityChanges).length ? { visibility: visibilityChanges } : {}),
          bio,
          city,
          ...(handles.instagram !== saved.instagram ? { instagram: handles.instagram } : {}),
          ...(handles.telegramHandle !== saved.telegramHandle
            ? { telegramHandle: handles.telegramHandle }
            : {}),
          ...(gender !== saved.gender ? { gender } : {}),
          ...(!user.birthDate && birthDate ? { birthDate } : {}),
        })}
      >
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
        <SocialFields
          values={handles}
          saved={saved}
          awards={fans ? settings.badges : []}
          visibility={visibility}
          onVisibilityChange={changeVisibility}
          onChange={(name, value) => setHandles((current) => ({ ...current, [name]: value }))}
        />
        <section className={ui.group} aria-labelledby="profile-details">
          <h2 id="profile-details">{t('personalDetails')}</h2>
          <div className={ui.detailsGrid}>
            <div>
              <Input
                name="birthDate"
                type="date"
                autoComplete="bday"
                label={t('birthDate')}
                value={user.birthDate || birthDate}
                readOnly={Boolean(user.birthDate)}
                aria-describedby={user.birthDate ? 'birth-correction' : undefined}
                onChange={(event) => editBirthDate(event.target.value)}
              />
              <VisibilityCheck
                field={t('birthDate')}
                name="showBirthDate"
                enabled={birthDateSchema.safeParse(birthDate).success}
                visibility={visibility}
                onChange={changeVisibility}
              />
            </div>
            <div>
              <Select
                name="gender"
                label={t('gender')}
                value={gender}
                onValueChange={editGender}
                items={genderItems}
              />
              <VisibilityCheck
                field={t('gender')}
                name="showGender"
                enabled={gender !== 'unspecified'}
                visibility={visibility}
                onChange={changeVisibility}
              />
            </div>
          </div>
          {user.birthDate && (
            <p id="birth-correction" className={ui.hint}>
              {t('profileBirthFixed')}
            </p>
          )}
        </section>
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
          {user.onboardingCompletedAt &&
            (!user.birthDate || hasReachedAge(user.birthDate, portal.adultAge)) && (
              <Switch
                name="adultConfirmed"
                checked={adult}
                onCheckedChange={setAdult}
                label={t('adultConsent', { age: portal.adultAge })}
              />
            )}
        </div>
      </SaveForm>
      <SaveForm
        hidden={active !== 'preferences'}
        values={() => ({ locale: language, currency, interests })}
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
        <div className={ui.interests}>
          <Interests value={interests} onChange={setInterests} />
        </div>
      </SaveForm>
      {fans && <AccountAwards locale={locale} userId={user.id} active={active === 'badges'} />}
    </>
  );
}
