import type { Payload, PayloadRequest } from 'payload';

export const defaultWordFilters = [
  { locale: 'ru', pattern: 'пидор', kind: 'word', severity: 'hide', category: 'slurs' },
  { locale: 'ru', pattern: 'пидорас', kind: 'word', severity: 'hide', category: 'slurs' },
  { locale: 'uk', pattern: 'підор', kind: 'word', severity: 'hide', category: 'slurs' },
  { locale: 'uk', pattern: 'підар', kind: 'word', severity: 'hide', category: 'slurs' },
  {
    locale: 'ru',
    pattern: 'геев надо убивать',
    kind: 'phrase',
    severity: 'block',
    category: 'hate',
  },
  {
    locale: 'uk',
    pattern: 'геїв треба вбивати',
    kind: 'phrase',
    severity: 'block',
    category: 'hate',
  },
  { locale: 'ru', pattern: 'я тебя убью', kind: 'phrase', severity: 'hide', category: 'threats' },
  { locale: 'uk', pattern: 'я тебе вб’ю', kind: 'phrase', severity: 'hide', category: 'threats' },
  {
    locale: 'ru',
    pattern: 'интим с несовершеннолетними',
    kind: 'phrase',
    severity: 'hide',
    category: 'sexual',
  },
  {
    locale: 'uk',
    pattern: 'інтим з неповнолітніми',
    kind: 'phrase',
    severity: 'hide',
    category: 'sexual',
  },
  {
    locale: 'ru',
    pattern: 'массовая рассылка рекламы',
    kind: 'phrase',
    severity: 'flag',
    category: 'spam',
  },
  {
    locale: 'uk',
    pattern: 'масове розсилання реклами',
    kind: 'phrase',
    severity: 'flag',
    category: 'spam',
  },
  { locale: 'ru', pattern: 'удвой депозит', kind: 'phrase', severity: 'hide', category: 'scam' },
  { locale: 'uk', pattern: 'подвой депозит', kind: 'phrase', severity: 'hide', category: 'scam' },
  { locale: 'ru', pattern: 'купить мефедрон', kind: 'phrase', severity: 'hide', category: 'drugs' },
  { locale: 'uk', pattern: 'купити мефедрон', kind: 'phrase', severity: 'hide', category: 'drugs' },
  {
    locale: 'ru',
    pattern: 'вот её домашний адрес',
    kind: 'phrase',
    severity: 'hide',
    category: 'doxxing',
  },
  {
    locale: 'uk',
    pattern: 'ось її домашня адреса',
    kind: 'phrase',
    severity: 'hide',
    category: 'doxxing',
  },
] as const;
export async function seedModerationFilters(payload: Payload, req?: PayloadRequest) {
  for (const filter of defaultWordFilters) {
    const existing = await payload.count({
      collection: 'wordFilters',
      req,
      overrideAccess: true,
      where: { locale: { equals: filter.locale }, pattern: { equals: filter.pattern } },
    });
    if (!existing.totalDocs)
      await payload.create({ collection: 'wordFilters', req, overrideAccess: true, data: filter });
  }
}
