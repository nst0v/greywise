'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { Input } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

import { accountRequest } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';

const nicknameResult = z.object({ available: z.boolean(), suggestions: z.array(z.string()) });

export function NicknameField({
  value,
  onChange,
  onValidityChange,
  initialNickname,
}: {
  value: string;
  onChange: (value: string) => void;
  initialNickname?: string;
  onValidityChange?: (valid: boolean) => void;
}) {
  const t = useTranslations('auth');
  const [checked, setChecked] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setChecked(value), 350);
    return () => clearTimeout(timer);
  }, [value]);
  const check = useQuery({
    queryKey: ['nickname', checked],
    enabled: checked.length >= 3 && checked !== initialNickname,
    queryFn: async () =>
      nicknameResult.parse(
        await accountRequest(`/api/account/nickname?value=${encodeURIComponent(checked)}`),
      ),
    retry: false,
  });
  useEffect(() => {
    onValidityChange?.(!value || (checked === value && check.data?.available === true));
  }, [value, checked, check.data?.available, onValidityChange]);
  return (
    <div className={styles.form}>
      <Input
        label={t('nickname')}
        name="nickname"
        autoComplete="nickname"
        autoCapitalize="none"
        minLength={3}
        maxLength={24}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby="nickname-status"
        hint={t('nicknameHint')}
      />
      <p id="nickname-status" className={styles.status} role="status">
        {check.isFetching
          ? t('nicknameChecking')
          : check.data && checked === value && checked !== initialNickname
            ? check.data.available
              ? t('nicknameAvailable')
              : t('errors.nicknameTaken')
            : ''}
      </p>
      {check.data && !check.data.available && checked === value && checked !== initialNickname && (
        <div className={styles.actions} aria-label={t('nicknameSuggestions')}>
          {check.data.suggestions.map((nickname) => (
            <PillButton key={nickname} variant="outline" onClick={() => onChange(nickname)}>
              {nickname}
            </PillButton>
          ))}
        </div>
      )}
      <RequestFeedback error={check.error} />
    </div>
  );
}
