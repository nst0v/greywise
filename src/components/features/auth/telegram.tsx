'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { z } from 'zod';

import { PillButton } from '@/components/ui/primitives';

import { accountRequest } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';

import type { Locale } from '@/i18n/config';

const configSchema = z.object({ telegramBotUsername: z.string().nullable(), vk: z.boolean() });
const challengeSchema = z.object({ url: z.url(), challenge: z.string() });

declare global {
  interface Window {
    greywieseTelegramLogin?: (user: unknown) => void;
  }
}

export function TelegramLogin({
  locale,
  link = false,
  initialChallenge,
}: {
  locale: Locale;
  link?: boolean;
  initialChallenge?: string;
}) {
  const t = useTranslations('auth');
  const [challenge, setChallenge] = useState(
    initialChallenge && /^[a-f0-9]{48}$/u.test(initialChallenge) ? initialChallenge : undefined,
  );
  const config = useQuery({
    queryKey: ['auth-config'],
    queryFn: async () => {
      const response = await fetch('/api/auth/config', { cache: 'no-store' });
      return configSchema.parse(await response.json());
    },
    retry: false,
  });
  const login = useMutation({
    mutationFn: (telegram: unknown) =>
      accountRequest('/api/auth/telegram', { locale, telegram, link }),
    onSuccess: (result) => window.location.assign(result.next ?? `/${locale}/account`),
  });
  const { mutate: telegramLogin } = login;
  const start = useMutation({
    mutationFn: () => accountRequest('/api/auth/telegram-start', { locale, link }),
    onSuccess: (result) => {
      const data = challengeSchema.parse(result);
      setChallenge(data.challenge);
      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.set('telegramChallenge', data.challenge);
      window.history.replaceState(null, '', returnUrl);
      window.location.assign(data.url);
    },
  });
  const poll = useQuery({
    queryKey: ['telegram-login', challenge],
    enabled: Boolean(challenge),
    queryFn: async () => {
      const result = await accountRequest('/api/auth/telegram-poll', { locale, challenge });
      if (result.next) window.location.assign(result.next);
      return result;
    },
    refetchInterval: (query) => (query.state.error || query.state.data?.next ? false : 4_000),
    refetchIntervalInBackground: true,
    retry: false,
  });
  const botUsername = config.data?.telegramBotUsername;
  const mountWidget = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || !botUsername) return;
      window.greywieseTelegramLogin = (user) => telegramLogin(user);
      const script = document.createElement('script');
      script.src = 'https://telegram.org/js/telegram-widget.js?22';
      script.async = true;
      script.dataset.telegramLogin = botUsername;
      script.dataset.size = 'large';
      script.dataset.radius = '999';
      script.dataset.onauth = 'window.greywieseTelegramLogin(user)';
      script.dataset.lang = locale;
      element.replaceChildren(script);
      return () => {
        element.replaceChildren();
        delete window.greywieseTelegramLogin;
      };
    },
    [botUsername, locale, telegramLogin],
  );

  if (config.isPending)
    return (
      <p className={styles.status} role="status">
        {t('loadingProviders')}
      </p>
    );
  if (!botUsername && !config.data?.vk) return null;
  return (
    <section className={styles.section} aria-label={t('connectedAccounts')}>
      {botUsername && (
        <>
          <div ref={mountWidget} aria-label={t('telegram')} />
          <PillButton variant="outline" disabled={start.isPending} onClick={() => start.mutate()}>
            {t('telegramDeepLink')}
          </PillButton>
          {challenge && (
            <p className={styles.status} role="status">
              {t('telegramWaiting')}
            </p>
          )}
        </>
      )}
      {config.data?.vk && (
        <PillButton
          variant="outline"
          href={`/api/auth/vk/start?locale=${locale}${link ? '&link=1' : ''}`}
        >
          {t('vk')}
        </PillButton>
      )}
      <RequestFeedback error={login.error ?? start.error ?? poll.error} />
    </section>
  );
}
