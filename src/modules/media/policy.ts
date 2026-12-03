import { z } from 'zod';

import { isEnabled } from '@/config/features';

export const mediaIdSchema = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export function isPublishedMediaOwner(
  item: { _status?: string | null; publishedAt?: string | null },
  now = Date.now(),
): boolean {
  return item._status === 'published' && (!item.publishedAt || Date.parse(item.publishedAt) <= now);
}
export function mediaRelationId(value: unknown): number | undefined {
  const parsed = mediaIdSchema.safeParse(
    value && typeof value === 'object' ? Reflect.get(value, 'id') : value,
  );
  return parsed.success ? parsed.data : undefined;
}
export function safeRange(value: string | null): string | undefined | false {
  if (!value) return undefined;
  const match = /^bytes=(\d*)-(\d*)$/u.exec(value);
  if (!match || (!match[1] && !match[2])) return false;
  const start = match[1] ? Number(match[1]) : undefined;
  const end = match[2] ? Number(match[2]) : undefined;
  if (
    (start !== undefined && !Number.isSafeInteger(start)) ||
    (end !== undefined && !Number.isSafeInteger(end)) ||
    (start !== undefined && end !== undefined && start > end) ||
    (start === undefined && end === 0)
  )
    return false;
  return value;
}

export function isMediaEnabled(kind: 'audio' | 'video' | 'gallery'): boolean {
  return kind === 'audio'
    ? isEnabled('music')
    : kind === 'video'
      ? isEnabled('watch')
      : isEnabled('fans') && isEnabled('fanUploads');
}
