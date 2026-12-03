import { z } from 'zod';

import { AuthError } from '@/modules/auth/errors';

import type { Where } from 'payload';

const cursorSchema = z
  .object({
    scope: z.string().max(500),
    values: z
      .array(z.union([z.string().max(300), z.number().finite(), z.boolean(), z.null()]))
      .max(4),
  })
  .strict();
export type CursorValue = z.infer<typeof cursorSchema>['values'][number];
export function encodeCursor(scope: string, values: CursorValue[]): string {
  return Buffer.from(JSON.stringify({ scope, values })).toString('base64url');
}
export function decodeCursor(
  raw: string | undefined,
  scope: string,
  length: number,
): CursorValue[] | null {
  if (!raw) return null;
  try {
    if (raw.length > 2000) throw new Error('Invalid cursor');
    const parsed = cursorSchema.parse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')));
    if (parsed.scope !== scope || parsed.values.length !== length)
      throw new Error('Invalid cursor');
    const id = parsed.values.at(-1);
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1 || id > 2147483647)
      throw new Error('Invalid cursor');
    return parsed.values;
  } catch {
    throw new AuthError('validation', 400);
  }
}
export type CursorOrder = { field: string; descending: boolean };
export function cursorWhere(order: CursorOrder[], values: CursorValue[]): Where {
  for (const [index, entry] of order.entries()) {
    const value = values[index];
    const valid =
      entry.field === 'isPinned'
        ? typeof value === 'boolean'
        : entry.field === 'createdAt'
          ? typeof value === 'string' && z.iso.datetime().safeParse(value).success
          : typeof value === 'number' && Number.isFinite(value) && value >= 0;
    if (!valid) throw new AuthError('validation', 400);
  }
  return {
    or: order.map((entry, index) => ({
      and: [
        ...order
          .slice(0, index)
          .map((previous, before) => ({ [previous.field]: { equals: values[before] } })),
        { [entry.field]: { [entry.descending ? 'less_than' : 'greater_than']: values[index] } },
      ],
    })),
  };
}
