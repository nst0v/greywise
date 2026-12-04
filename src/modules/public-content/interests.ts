import type { ContentInterest } from './types';

export const interestStorageKey = (scope: string) => `greywiese:audience:${scope}`;

export function storedInterestIds(raw: string | null, items: readonly ContentInterest[]): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    const known = new Set(items.map((item) => item.id));
    return Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === 'string' && known.has(id)))]
      : [];
  } catch {
    return [];
  }
}
