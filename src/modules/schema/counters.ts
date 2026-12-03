import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';
import { counterColumns, readCounterSnapshot } from '@/lib/db/counters';

import type { CounterCollection } from '@/lib/db/counters';
import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook, Field } from 'payload';

export function protectCounters(fields: Field[]): CollectionBeforeValidateHook {
  const names = fields.flatMap((field) =>
    'name' in field && field.custom?.counter ? [field.name] : [],
  );
  return ({ data, originalDoc, operation, req }) => {
    if (!data) return data;
    // Payload resets supply the existing database document without originalDoc.
    if (operation === 'update' && req.context?.authPasswordReset === true) return data;
    for (const name of names) {
      const expected: unknown = operation === 'create' ? 0 : (originalDoc?.[name] ?? 0);
      if (data[name] !== undefined && data[name] !== expected) {
        const messages = getAdminMessages(req.i18n.language);
        throw new APIError(messages.schema.protectedCounter, 400);
      }
    }
    return data;
  };
}

export function preserveCounters(fields: Field[]): CollectionBeforeChangeHook {
  const hasCounters = fields.some((field) => field.custom?.counter);
  return async ({ data, operation, originalDoc, collection, req }) => {
    if (!hasCounters || operation === 'create') return data;
    if (!(collection.slug in counterColumns)) throw new Error('Missing counter mapping.');
    // Payload edits the latest version; live SQL counters must survive stale draft snapshots.
    const snapshot = await readCounterSnapshot(
      req,
      collection.slug as CounterCollection,
      originalDoc.id,
    );
    return { ...data, ...snapshot };
  };
}
