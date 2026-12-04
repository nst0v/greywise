import 'server-only';

import { z } from 'zod';

import { commerceOptions } from '@/modules/schema/commerce-constants';

import { assertShopEditor } from './admin';
import { shopAdminCopy } from './admin-copy';
import { makePackingSlip } from './packing-slip';

import type { Locale } from '@/i18n/config';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export function csvCell(value: unknown): string {
  const text = typeof value === 'string' ? value : (JSON.stringify(value) ?? '');
  const safe = /^[\s]*[=+\-@]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
function contactLines(value: unknown): string[] {
  return value && typeof value === 'object'
    ? Object.values(value).filter((item): item is string => typeof item === 'string')
    : [];
}

export async function exportOrdersCsv(payload: Payload, user: User, locale: Locale, page = 1) {
  assertShopEditor(user);
  const result = await payload.find({
    collection: 'orders',
    user,
    overrideAccess: false,
    depth: 0,
    limit: 20,
    page: z.number().int().min(1).max(10000).parse(page),
    sort: '-createdAt',
  });
  const t = shopAdminCopy[locale];
  const rows: unknown[][] = [
    [
      t.number,
      t.created,
      t.status,
      t.currency,
      t.subtotal,
      t.discount,
      t.delivery,
      t.total,
      t.track,
      t.customer,
      t.address,
      t.items,
    ],
  ];
  for (const order of result.docs)
    rows.push([
      order.number,
      order.createdAt,
      commerceOptions([order.status])[0]?.label[locale],
      order.currency,
      order.subtotal,
      order.discount,
      order.shippingCost,
      order.total,
      order.trackingNumber ?? '',
      order.contact,
      order.address,
      order.items,
    ]);
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
export async function exportPackingSlip(
  payload: Payload,
  user: User,
  locale: Locale,
  orderId: number,
) {
  assertShopEditor(user);
  const order = await payload.findByID({
    collection: 'orders',
    id: z.number().int().positive().parse(orderId),
    user,
    overrideAccess: false,
    depth: 0,
  });
  const t = shopAdminCopy[locale];
  return makePackingSlip([
    'greywiese',
    `${t.number}: ${order.number}`,
    t.testNotice,
    `${t.created}: ${new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(order.createdAt))}`,
    `${t.status}: ${commerceOptions([order.status])[0]?.label[locale] ?? ''}`,
    '',
    t.customer,
    ...contactLines(order.contact),
    t.address,
    ...contactLines(order.address),
    `${t.delivery}: ${commerceOptions([order.shippingMethod])[0]?.label[locale] ?? ''}`,
    `${t.track}: ${order.trackingNumber ?? ''}`,
    '',
    t.items,
    ...order.items.flatMap((item) => [
      item.titleSnapshot,
      `${item.sku} · ${t.count}: ${item.qty} · ${t.unitPrice}: ${new Intl.NumberFormat(locale, { style: 'currency', currency: order.currency }).format(item.price / 100)}`,
    ]),
    '',
    `${t.total}: ${new Intl.NumberFormat(locale, { style: 'currency', currency: order.currency }).format(order.total / 100)}`,
    ...(order.comment ? [order.comment] : []),
  ]);
}
