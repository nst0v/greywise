import { describe, expect, it, vi } from 'vitest';

import { changeCounter } from '@/lib/db/counters';
import { emitDomainEvent, onDomainEvent } from '@/lib/events';

import { protectCounters } from './counters';
import { f } from './fields';
import { transliterateSlug } from './slugs';
import { fieldsWriteSchema } from './validation';

import type { DomainEvent } from '@/lib/events';
import type { CollectionBeforeChangeHook, PayloadRequest } from 'payload';

describe('schema shared boundaries', () => {
  it('transliterates the complete Ukrainian alphabet, punctuation and Russian words', () => {
    expect(transliterateSlug('Її єдина ґава — і мій спів', 'uk')).toBe(
      'yiyi-yedyna-gava-i-miy-spiv',
    );
    expect(transliterateSlug('Тёплый вечер: ещё песня')).toBe('tyoplyy-vecher-eshchyo-pesnya');
    expect(transliterateSlug('  Голос   поруч!  ')).toBe('golos-poruch');
    expect(transliterateSlug('💛')).toBe('');
  });
  it('validates nested amounts, language values and actual dates before Payload writes', () => {
    const schema = fieldsWriteSchema([
      f.array(
        'prices',
        ['Цены', 'Ціни'],
        [
          f.select('currency', ['Валюта', 'Валюта'], ['RUB', 'UAH', 'EUR']),
          f.number('amount', ['Цена', 'Ціна'], { min: 0 }),
        ],
      ),
      f.date('startsAt', ['Дата', 'Дата']),
      f.text('title', ['Название', 'Назва'], { localized: true, maxLength: 20 }),
    ]);
    expect(
      schema.safeParse({
        prices: [{ currency: 'EUR', amount: 1500 }],
        startsAt: '2026-12-03T10:00:00.000Z',
        title: { ru: 'Тихий вечер', uk: 'Тихий вечір' },
      }).success,
    ).toBe(true);
    for (const data of [
      { prices: [{ currency: 'USD', amount: 5 }] },
      { prices: [{ currency: 'RUB', amount: 1.5 }] },
      { prices: [{ amount: -1 }] },
      { startsAt: 'yesterday' },
      { title: { en: 'Wrong locale' } },
    ])
      expect(schema.safeParse(data).success).toBe(false);
  });
  it('preserves fractional video times while money and counters remain integers', () => {
    const schema = fieldsWriteSchema([
      ...['durationSec', 'trimStart', 'trimEnd'].map((name) =>
        f.number(name, ['Время', 'Час'], { min: 0, max: 60 }),
      ),
      f.number('amount', ['Цена', 'Ціна'], { min: 0 }),
      f.counter('likesCount', ['Нравится', 'Вподобання']),
    ]);
    expect(
      schema.safeParse({
        durationSec: 1.533333,
        trimStart: 0.3,
        trimEnd: 1.4,
        amount: 150,
        likesCount: 2,
      }).success,
    ).toBe(true);
    for (const invalid of [
      { durationSec: NaN },
      { durationSec: Infinity },
      { durationSec: -0.1 },
      { trimEnd: 60.1 },
      { amount: 1.5 },
      { likesCount: 0.5 },
    ])
      expect(schema.safeParse(invalid).success).toBe(false);
  });
  it('protects counters even when callers deliberately bypass collection access', () => {
    const hook = protectCounters([f.counter('playCount', ['Прослушивания', 'Прослуховування'])]);
    const input = {
      data: { playCount: 0 },
      operation: 'create',
      req: { i18n: { language: 'ru' } },
    } as unknown as Parameters<CollectionBeforeChangeHook>[0];
    expect(hook(input)).toMatchObject({ playCount: 0 });
    expect(() => hook({ ...input, data: { playCount: 10 } })).toThrow();
    expect(
      hook({
        ...input,
        operation: 'update',
        originalDoc: { playCount: 5 },
        data: { playCount: 5 },
      }),
    ).toMatchObject({ playCount: 5 });
  });
  it('requires an active database transaction for every SQL counter write', async () => {
    const req = { payload: { db: { sessions: {} } } } as unknown as PayloadRequest;
    await expect(changeCounter(req, 'tracks', 1, 'playCount', 1)).rejects.toThrow('transaction');
    await expect(changeCounter(req, 'tracks', 1, 'playCount', 1.5)).rejects.toThrow();
  });
  it('awaits listeners and propagates failures into the triggering transaction', async () => {
    const listener = vi.fn().mockResolvedValue(undefined);
    const unsubscribe = onDomainEvent(listener);
    const event = {
      type: 'record.changed',
      collection: 'tracks',
      id: 1,
      operation: 'create',
      doc: { id: 1 },
      req: {},
    } as unknown as DomainEvent;
    await emitDomainEvent(event);
    expect(listener).toHaveBeenCalledWith(event);
    unsubscribe();
    const removeFailing = onDomainEvent(() => {
      throw new Error('transaction must roll back');
    });
    try {
      await expect(emitDomainEvent(event)).rejects.toThrow('roll back');
    } finally {
      removeFailing();
    }
  });
});
