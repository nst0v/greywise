'use client';

import { useEffect, useMemo, useState } from 'react';

import { chatScene } from '@/modules/demo/chat-scene.ru';
import { firstFans } from '@/modules/demo/fan-handles';

import type { Locale } from '@/i18n/config';

export type DemoLine = {
  demo: true;
  id: string;
  nickname: string;
  text: string;
  language: Locale;
  createdAt: string;
  pending: false;
};

export function useScene(enabled: boolean, closed: boolean) {
  const [arrivals, setArrivals] = useState<string[]>([]);
  const [read, setRead] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const timers = chatScene.map(({ delay }) =>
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
            const step = chatScene[index];
            return step
              ? [
                  {
                    demo: true,
                    pending: false,
                    id: `line${index + 1}`,
                    createdAt,
                    nickname: firstFans[step.actor],
                    language: 'ru',
                    text: step.text,
                  },
                ]
              : [];
          })
        : [],
    [enabled, arrivals],
  );
  return { lines, unread: enabled && closed ? Math.max(0, arrivals.length - read) : 0 };
}
