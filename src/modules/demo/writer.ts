import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import type { Locale } from '@/i18n/config';
import type { User } from '@/payload-types';
import type {
  CollectionSlug,
  DataFromCollectionSlug,
  File,
  Payload,
  PayloadRequest,
  RequiredDataFromCollectionSlug,
} from 'payload';

export const demoContext = { demoSeed: true, skipPasswordBreachCheck: true, forumLinkSync: true };

// Localized arrays share row IDs; replacing them would discard the other language.
export function localizedRows(value: unknown, original: unknown): unknown {
  if (Array.isArray(value)) {
    const rows = Array.isArray(original) ? original : [];
    return value.map((row: unknown, index) => {
      const translated = localizedRows(row, rows[index]);
      const source = rows[index];
      return translated &&
        typeof translated === 'object' &&
        source &&
        typeof source === 'object' &&
        'id' in source
        ? { ...translated, id: source.id }
        : translated;
    });
  }
  if (!value || typeof value !== 'object') return value;
  const source = original && typeof original === 'object' ? original : {};
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      localizedRows(entry, Reflect.get(source, key)),
    ]),
  );
}

export function demoWriter(payload: Payload, user?: User, req?: PayloadRequest) {
  // Cloud storage retains the first upload in req.context and replays it on
  // metadata-only writes. Share the transaction, never the upload request.
  const request = (file?: File) =>
    file && req ? { transactionID: req.transactionID, user: req.user } : req;

  async function create<C extends CollectionSlug>(
    collection: C,
    data: Record<string, unknown>,
    file?: File,
  ): Promise<DataFromCollectionSlug<C>> {
    return payload.create({
      locale: 'ru',
      collection,
      req: request(file),
      user,
      overrideAccess: true,
      depth: 0,
      context: { ...demoContext },
      disableVerificationEmail: true,
      data: { ...data, demo: true } as RequiredDataFromCollectionSlug<C>,
      ...(file ? { file } : {}),
    });
  }
  async function bilingual(
    collection: CollectionSlug,
    data: (locale: Locale) => Record<string, unknown>,
    file?: File,
  ): Promise<{ id: number }> {
    const content = Boolean(payload.collections[collection].config.versions);
    const doc = await create(
      collection,
      { ...data('ru'), ...(content ? { _status: 'draft' } : {}) },
      file,
    );
    const ukrainian = data('uk');
    const translated = localizedRows(ukrainian, doc) as Record<string, unknown>;
    for (const field of payload.collections[collection].config.fields)
      if ('name' in field && (field.type === 'blocks' || field.type === 'array') && field.localized)
        translated[field.name] = ukrainian[field.name];
    await payload.update({
      collection,
      req: request(file),
      user,
      id: doc.id,
      locale: 'uk',
      overrideAccess: true,
      depth: 0,
      context: { ...demoContext },
      data: translated as RequiredDataFromCollectionSlug<CollectionSlug>,
    });
    if (content)
      await payload.update({
        collection,
        req: request(file),
        user,
        id: doc.id,
        locale: 'ru',
        overrideAccess: true,
        depth: 0,
        context: { ...demoContext },
        data: { _status: 'published' } as RequiredDataFromCollectionSlug<CollectionSlug>,
      });
    if (typeof doc.id !== 'number') throw new Error('Demo collections require numeric IDs.');
    return { id: doc.id };
  }
  async function counters(table: string, id: number, values: Record<string, number>) {
    const assignments = sql.join(
      Object.entries(values).map(([key, value]) => sql`${sql.identifier(key)}=${value}`),
      sql`, `,
    );
    await payload.db.drizzle.execute(
      sql`UPDATE ${sql.identifier(table)} SET ${assignments} WHERE id=${id} AND demo=true`,
    );
  }
  return { create, bilingual, counters };
}

export type DemoWriter = ReturnType<typeof demoWriter>;
export const day = 86_400_000;
export const demoDate = (now: number, daysAgo: number) =>
  new Date(now - daysAgo * day).toISOString();
export function at<T>(values: readonly T[], index: number): T {
  const value = values[index % values.length];
  if (value === undefined) throw new Error('Empty demo fixture');
  return value;
}
