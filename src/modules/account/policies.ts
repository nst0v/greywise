import { z } from 'zod';

import { portal } from '@/config/portal';
import { routes } from '@/config/routes';

export const interests = [
  'music',
  'concerts',
  'merch',
  'blog',
  'courses',
  'fanArt',
  'discussions',
] as const;
export const reservedNicknames = [
  'admin',
  'moderator',
  'greywise',
  'greywiese',
  'support',
  'mine',
  'deleted_fan',
  ...Object.values(routes).flatMap(({ pattern }) => {
    const segments = pattern.split('/');
    const name = segments[2];
    return segments.length === 3 && segments[1] === 'fans' && name && !name.includes('[')
      ? [name]
      : [];
  }),
];
export const nicknameSchema = z
  .string()
  .trim()
  .normalize('NFKC')
  .toLowerCase()
  .min(3)
  .max(24)
  .regex(/^[\p{L}\p{N}._]+$/u)
  .refine((value) => !reservedNicknames.includes(value));

export function nicknameSuggestions(value: string): string[] {
  const base =
    value
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}._]/gu, '')
      .slice(0, 17) || 'fan';
  return [1, 2, 3].map((suffix) => `${base}_${suffix}`);
}

export function deletionDue(deletedAt: string | null | undefined, now = Date.now()): boolean {
  if (!deletedAt) return false;
  const since = Date.parse(deletedAt);
  return Number.isFinite(since) && now >= since + portal.deletionGraceDays * 86_400_000;
}

export function canDisconnect(
  methods: { email: boolean; telegram: boolean; vk: boolean },
  provider: keyof typeof methods,
): boolean {
  return (
    !methods[provider] ||
    Object.entries(methods).some(([method, enabled]) => method !== provider && enabled)
  );
}

export const timezoneSchema = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat('ru', { timeZone: value });
    return true;
  } catch {
    return false;
  }
});
