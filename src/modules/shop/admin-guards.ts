import { sql } from '@payloadcms/db-postgres';
import { APIError } from 'payload';
import { z } from 'zod';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { CollectionBeforeChangeHook } from 'payload';

const inventory = z.array(
  z.object({ sku: z.string(), stock: z.coerce.number(), reserved: z.coerce.number() }),
);
const failure = {
  ru: 'Меняйте остатки и статусы через управление магазином.',
  uk: 'Змінюйте залишки та стани через керування крамницею.',
};

export const protectOrderUpdate: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (originalDoc?.id && !req.context.shopMutation && !req.context.paymentsMutation)
    throw new APIError(failure[req.i18n.language === 'uk' ? 'uk' : 'ru'], 403);
  return data;
};

export const preserveProductInventory: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  if (
    !originalDoc?.id ||
    !Array.isArray(data.variants) ||
    req.context.shopMutation ||
    req.context.paymentsMutation
  )
    return data;
  const transactionID = await req.transactionID;
  const db = (
    transactionID == null ? undefined : req.payload.db.sessions?.[String(transactionID)]?.db
  ) as Pick<PostgresAdapter['drizzle'], 'execute'> | undefined;
  if (!db) throw new APIError(failure[req.i18n.language === 'uk' ? 'uk' : 'ru'], 409);
  await db.execute(sql`SELECT id FROM products WHERE id=${originalDoc.id} FOR UPDATE`);
  const result = await db.execute(
    sql`SELECT sku, stock, reserved FROM products_variants WHERE _parent_id=${originalDoc.id}`,
  );
  const current = inventory.parse(result.rows);
  const original = inventory.parse(originalDoc.variants);
  const incoming = data.variants as Record<string, unknown>[];
  const invalid =
    incoming.some((row) => {
      const old = original.find((item) => item.sku === row.sku);
      return old && (row.stock !== old.stock || row.reserved !== old.reserved);
    }) ||
    current.some(
      (row) =>
        (row.stock > 0 || row.reserved > 0) && !incoming.some((item) => item.sku === row.sku),
    );
  if (invalid) throw new APIError(failure[req.i18n.language === 'uk' ? 'uk' : 'ru'], 403);
  data.variants = incoming.map((row) => {
    const saved = current.find((item) => item.sku === row.sku);
    return saved
      ? { ...row, stock: saved.stock, reserved: saved.reserved }
      : { ...row, stock: 0, reserved: 0 };
  });
  return data;
};
