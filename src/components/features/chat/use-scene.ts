'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';

import { fanIdentity } from '@/modules/demo/personas';

import type { Locale } from '@/i18n/config';

const script = [
  { line: 'line1', actor: 0, delay: 5500 },
  { line: 'line2', actor: 3, delay: 11500 },
  { line: 'line3', actor: 1, delay: 19000 },
  { line: 'line4', actor: 0, delay: 27000 },
  { line: 'line5', actor: 3, delay: 35000 },
  { line: 'line6', actor: 1, delay: 42000 },
] as const;

export type DemoLine = {
  demo: true;
  id: string;
  nickname: string;
  text: string;
  language: Locale;
  createdAt: string;
  pending: false;
};

export function useScene(enabled: boolean, closed: boolean, locale: Locale) {
  const t = useTranslations('chat.scene');
  const [arrivals, setArrivals] = useState<string[]>([]);
  const [read, setRead] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const timers = script.map(({ delay }) =>
      setTimeout(() => {
        const now = new Date().toISOString();
        setArrivals((previous) => [...previous, now]);
      }, delay),
    );
    return () => timers.forEach(clearTimeout);
  }, [enabled]);
  useEffect(() => {
    if (!closed) setRead(arrivals.length);
  }, [closed, arrivals.length]);
  const lines = useMemo<DemoLine[]>(
    () =>
      enabled
        ? arrivals.flatMap((createdAt, index) => {
            const step = script[index];
            return step
              ? [
                  {
                    demo: true,
                    pending: false,
                    id: step.line,
                    createdAt,
                    nickname: fanIdentity(step.actor).nickname,
                    language: locale,
                    text: t(step.line),
                  },
                ]
              : [];
          })
        : [],
    [enabled, arrivals, locale, t],
  );
  return { lines, unread: enabled && closed ? Math.max(0, arrivals.length - read) : 0 };
}
