import { APIError } from 'payload';
import { z } from 'zod';

import { getAdminMessages } from '@/i18n/admin';

import type { CollectionBeforeValidateHook } from 'payload';

const integerNames = new Set([
  'amount',
  'vipAmount',
  'unitPrice',
  'maxPerPerson',
  'maxPerOrder',
  'beforeStock',
  'afterStock',
  'maxUses',
  'usedCount',
  'months',
  'stock',
  'reserved',
  'subtotal',
  'discount',
  'shippingCost',
  'total',
  'price',
  'qty',
  'count',
  'clicks',
  'attempts',
  'level',
  'sort',
  'vipEarlyAccessMinutes',
]);

export const commerceWriteSchema = z.record(z.string(), z.unknown()).superRefine((data, ctx) => {
  function visit(value: unknown, path: (string | number)[]) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, [...path, index]));
      return;
    }
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (
        integerNames.has(key) &&
        child != null &&
        !z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).safeParse(child).success
      ) {
        ctx.addIssue({ code: 'custom', path: [...path, key], message: 'invalid_integer' });
      }
      visit(child, [...path, key]);
    }
    const prices: unknown = Reflect.get(value, 'prices');
    if (Array.isArray(prices)) {
      const seen = new Set<string>();
      prices.forEach((price, index) => {
        if (!price || typeof price !== 'object') return;
        const key = `${String(Reflect.get(price, 'currency'))}:${String(Reflect.get(price, 'interval') ?? 'once')}`;
        if (seen.has(key))
          ctx.addIssue({
            code: 'custom',
            path: [...path, 'prices', index],
            message: 'duplicate_price',
          });
        seen.add(key);
        const amount: unknown = Reflect.get(price, 'amount');
        const vipAmount: unknown = Reflect.get(price, 'vipAmount');
        if (typeof amount === 'number' && typeof vipAmount === 'number' && vipAmount > amount) {
          ctx.addIssue({
            code: 'custom',
            path: [...path, 'prices', index, 'vipAmount'],
            message: 'invalid_vip_price',
          });
        }
      });
    }
  }
  visit(data, []);
  if (
    (data.type === 'percent' || data.type === 'amount') &&
    !z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).safeParse(data.value).success
  ) {
    ctx.addIssue({ code: 'custom', path: ['value'], message: 'invalid_integer' });
  }
  if (
    data.delta != null &&
    !z
      .number()
      .int()
      .safe()
      .refine((value) => value !== 0)
      .safeParse(data.delta).success
  ) {
    ctx.addIssue({ code: 'custom', path: ['delta'], message: 'invalid_stock_delta' });
  }
  if (data.type === 'percent' && typeof data.value === 'number' && data.value > 100) {
    ctx.addIssue({ code: 'custom', path: ['value'], message: 'invalid_percent' });
  }
  if (data.type === 'amount' && !['RUB', 'UAH', 'EUR'].includes(String(data.currency))) {
    ctx.addIssue({ code: 'custom', path: ['currency'], message: 'amount_currency_required' });
  }
  if (
    typeof data.subtotal === 'number' &&
    typeof data.discount === 'number' &&
    typeof data.shippingCost === 'number' &&
    typeof data.total === 'number'
  ) {
    if (
      data.discount > data.subtotal ||
      data.total !== data.subtotal - data.discount + data.shippingCost
    ) {
      ctx.addIssue({ code: 'custom', path: ['total'], message: 'invalid_order_total' });
    }
    if (Array.isArray(data.items)) {
      const subtotal = data.items.reduce((sum: number, item: unknown) => {
        if (!item || typeof item !== 'object') return sum;
        const price: unknown = Reflect.get(item, 'price');
        const qty: unknown = Reflect.get(item, 'qty');
        return sum + (typeof price === 'number' && typeof qty === 'number' ? price * qty : 0);
      }, 0);
      if (!Number.isSafeInteger(subtotal) || subtotal !== data.subtotal) {
        ctx.addIssue({ code: 'custom', path: ['subtotal'], message: 'invalid_order_subtotal' });
      }
    }
  }
  const variants = data.variants;
  if (Array.isArray(variants)) {
    const skus = new Set<string>();
    for (const [index, variant] of variants.entries()) {
      if (!variant || typeof variant !== 'object') continue;
      const sku: unknown = Reflect.get(variant, 'sku');
      if (typeof sku === 'string') {
        if (skus.has(sku))
          ctx.addIssue({
            code: 'custom',
            path: ['variants', index, 'sku'],
            message: 'duplicate_sku',
          });
        skus.add(sku);
      }
      const stock: unknown = Reflect.get(variant, 'stock');
      const reserved: unknown = Reflect.get(variant, 'reserved');
      if (typeof stock === 'number' && typeof reserved === 'number' && reserved > stock) {
        ctx.addIssue({
          code: 'custom',
          path: ['variants', index, 'reserved'],
          message: 'reserved_exceeds_stock',
        });
      }
    }
  }
  for (const [start, end] of [
    ['startsAt', 'endsAt'],
    ['currentPeriodStart', 'currentPeriodEnd'],
  ] as const) {
    const from = data[start];
    const until = data[end];
    if (
      typeof from === 'string' &&
      typeof until === 'string' &&
      Date.parse(until) <= Date.parse(from)
    ) {
      ctx.addIssue({ code: 'custom', path: [end], message: 'invalid_period' });
    }
  }
  for (const key of ['targetPath', 'path'] as const) {
    const value = data[key];
    if (typeof value === 'string' && !/^\/(?!\/)[^\\\u0000-\u0020]*$/u.test(value)) {
      ctx.addIssue({ code: 'custom', path: [key], message: 'invalid_internal_path' });
    }
  }
});

export const validateCommerceWrite: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  const result = commerceWriteSchema.safeParse({ ...originalDoc, ...data });
  if (!result.success) {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.invalidCommerce, 400);
  }
  return data;
};

export function normalizePageViewData(
  data: Record<string, unknown>,
  original: Record<string, unknown> = {},
) {
  const result = { ...data };
  for (const key of ['referrerHost', 'utmSource', 'utmMedium', 'utmCampaign']) {
    result[key] = (result[key] === undefined ? original[key] : result[key]) ?? '';
  }
  if (typeof result.date === 'string') {
    const day = new Date(result.date);
    if (Number.isFinite(day.getTime())) {
      day.setUTCHours(0, 0, 0, 0);
      result.date = day.toISOString();
    }
  }
  return result;
}

export const normalizePageViewDimensions: CollectionBeforeValidateHook = ({ data, originalDoc }) =>
  data ? normalizePageViewData(data, originalDoc) : data;
