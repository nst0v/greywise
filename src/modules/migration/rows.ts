import { createHash } from 'node:crypto';

import type { LegacyItem } from './source';

function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
    : [];
}

// Payload replaces shared array rows unless their IDs survive locale-specific updates.
export function preserveImportedRows<T extends Record<string, unknown>>(
  incoming: T[],
  previous: unknown,
  key: keyof T & string,
  path: string,
): (T & { id: string })[] {
  const existing = rows(previous);
  const matched = new Set<string>();
  const sourceKeys = new Set<unknown>();
  const result = incoming.map((row) => {
    const identity = row[key];
    if (sourceKeys.has(identity))
      throw new Error(`Ambiguous source rows at ${path}: ${String(identity)}`);
    sourceKeys.add(identity);
    const generated = createHash('sha256')
      .update(`${path}:${String(identity)}`)
      .digest('hex')
      .slice(0, 24);
    const candidates = existing.filter((old) => old.id === generated || old[key] === identity);
    if (candidates.length > 1)
      throw new Error(`Ambiguous existing rows at ${path}: ${String(identity)}`);
    const old = candidates[0];
    const id = typeof old?.id === 'string' ? old.id : generated;
    matched.add(id);
    return { ...old, ...row, id };
  });
  if (existing.some((row) => typeof row.id !== 'string' || !matched.has(row.id)))
    throw new Error(
      `Existing rows at ${path} no longer match the source. Review their mapping before importing; editorial translations were preserved.`,
    );
  return result;
}

export function preserveCourseRows(
  source: LegacyItem['courseData'],
  previous: unknown,
  identity: string,
): LegacyItem['courseData'] {
  if (!source) return source;
  const old = previous && typeof previous === 'object' ? (previous as Record<string, unknown>) : {};
  const result = { ...source };
  if (source.episodes) {
    result.episodes = preserveImportedRows(
      source.episodes,
      old.episodes,
      'number',
      `${identity}:episodes`,
    ).map((episode) => {
      const before = rows(old.episodes).find((row) => row.id === episode.id);
      return source.episodes?.find((row) => row.number === episode.number)?.lessons
        ? {
            ...episode,
            lessons: preserveImportedRows(
              episode.lessons ?? [],
              before?.lessons,
              'title',
              `${identity}:episodes:${episode.number}:lessons`,
            ),
          }
        : episode;
    });
  }
  if (source.stats)
    result.stats = preserveImportedRows(source.stats, old.stats, 'label', `${identity}:stats`);
  if (source.audienceChecklist)
    result.audienceChecklist = preserveImportedRows(
      source.audienceChecklist,
      old.audienceChecklist,
      'text',
      `${identity}:audienceChecklist`,
    );
  if (source.outcomes)
    result.outcomes = preserveImportedRows(
      source.outcomes,
      old.outcomes,
      'text',
      `${identity}:outcomes`,
    );
  if (source.tariffs) {
    result.tariffs = preserveImportedRows(
      source.tariffs,
      old.tariffs,
      'name',
      `${identity}:tariffs`,
    ).map((tariff) => {
      const before = rows(old.tariffs).find((row) => row.id === tariff.id);
      // Explicit prices added by the artist must survive an export lacking that currency.
      const extraPrices = rows(before?.prices).flatMap<(typeof tariff.prices)[number]>((price) => {
        if (tariff.prices.some((entry) => entry.currency === price.currency)) return [];
        return (price.currency === 'RUB' || price.currency === 'UAH' || price.currency === 'EUR') &&
          typeof price.amount === 'number'
          ? [{ currency: price.currency, amount: price.amount }]
          : [];
      });
      return {
        ...tariff,
        features: preserveImportedRows(
          tariff.features,
          before?.features,
          'text',
          `${identity}:tariffs:${tariff.id}:features`,
        ),
        prices: preserveImportedRows(
          [...tariff.prices, ...extraPrices],
          before?.prices,
          'currency',
          `${identity}:tariffs:${tariff.id}:prices`,
        ),
      };
    });
  }
  return result;
}
