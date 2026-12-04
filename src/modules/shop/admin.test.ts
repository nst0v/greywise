import { readFile } from 'node:fs/promises';

import { describe, expect, it, vi } from 'vitest';

import { assertShopEditor } from './admin';
import { preserveProductInventory, protectOrderUpdate } from './admin-guards';
import { csvCell } from './exports';
import { fontGlyphMap, makePackingSlip } from './packing-slip';

import type { User } from '@/payload-types';
import type { CollectionBeforeChangeHook } from 'payload';

function inventoryHook(
  data: Record<string, unknown>,
  context: Record<string, unknown> = {},
  current = [{ sku: 'A', stock: '3', reserved: '1' }],
) {
  const execute = vi
    .fn()
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: current });
  const args = {
    data,
    originalDoc: { id: 1, variants: [{ sku: 'A', stock: 5, reserved: 0 }] },
    req: {
      transactionID: '1',
      context,
      i18n: { language: 'uk' },
      payload: { db: { sessions: { '1': { db: { execute } } } } },
    },
  } as unknown as Parameters<CollectionBeforeChangeHook>[0];
  return { run: () => preserveProductInventory(args), execute };
}

describe('shop admin safety and exports', () => {
  it('allows ordinary product and order creation when Payload supplies an empty original document', async () => {
    const args = {
      data: { variants: [{ sku: 'A', stock: 5, reserved: 0 }] },
      originalDoc: {},
      req: { context: {}, i18n: { language: 'ru' } },
    } as unknown as Parameters<CollectionBeforeChangeHook>[0];
    expect(await preserveProductInventory(args)).toEqual(args.data);
    expect(protectOrderUpdate(args)).toEqual(args.data);
  });
  it('only artists and admins can manage stock or export private orders', () => {
    expect(() => assertShopEditor({ id: 1, roles: ['artist'] } as User)).not.toThrow();
    expect(() => assertShopEditor({ id: 1, roles: ['admin'] } as User)).not.toThrow();
    for (const roles of [['fan'], ['moderator'], ['vip']])
      expect(() => assertShopEditor({ id: 1, roles } as User)).toThrow();
  });
  it('keeps fresh locked counters when an editorial autosave has stale inventory', async () => {
    const hook = inventoryHook({ variants: [{ sku: 'A', stock: 5, reserved: 0, size: 'M' }] });
    expect(await hook.run()).toEqual({
      variants: [{ sku: 'A', stock: 3, reserved: 1, size: 'M' }],
    });
    expect(hook.execute).toHaveBeenCalledTimes(2);
  });
  it('rejects direct counter edits and removal of stocked variants', async () => {
    await expect(
      inventoryHook({ variants: [{ sku: 'A', stock: 100, reserved: 0 }] }).run(),
    ).rejects.toMatchObject({ status: 403 });
    await expect(inventoryHook({ variants: [] }).run()).rejects.toMatchObject({ status: 403 });
  });
  it('allows the transactional stock/payment services to update their records', async () => {
    const data = { variants: [{ sku: 'A', stock: 3, reserved: 1 }] };
    expect(await inventoryHook(data, { shopMutation: true }).run()).toEqual(data);
    expect(() =>
      protectOrderUpdate({
        data: { status: 'shipped' },
        originalDoc: { id: 1 },
        req: { context: {}, i18n: { language: 'ru' } },
      } as unknown as Parameters<CollectionBeforeChangeHook>[0]),
    ).toThrow();
    expect(
      protectOrderUpdate({
        data: { status: 'paid' },
        originalDoc: { id: 1 },
        req: { context: { paymentsMutation: true } },
      } as unknown as Parameters<CollectionBeforeChangeHook>[0]),
    ).toEqual({ status: 'paid' });
  });
  it('quotes CSV and neutralizes spreadsheet formulas including leading whitespace', () => {
    expect(csvCell('=HYPERLINK("bad")')).toBe('"\'=HYPERLINK(""bad"")"');
    expect(csvCell('  @SUM(1)')).toBe('"\'  @SUM(1)"');
    expect(csvCell('Українська, "річ"')).toBe('"Українська, ""річ"""');
  });
  it('embeds a real Cyrillic font and emits a paginated PDF with valid xref offset', async () => {
    const font = await readFile('public/fonts/GolosText-OG.ttf');
    const glyphs = fontGlyphMap(font);
    expect(glyphs.readUInt16BE('Ї'.charCodeAt(0) * 2)).toBeGreaterThan(0);
    expect(glyphs.readUInt16BE('Ж'.charCodeAt(0) * 2)).toBeGreaterThan(0);
    const pdf = Buffer.from(
      await makePackingSlip(Array.from({ length: 50 }, () => 'Замовлення · Заказ')),
    );
    const text = pdf.toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text).toContain('/FontFile2 6 0 R');
    const xref = Number(/startxref\n(\d+)/u.exec(text)?.[1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
  });
});
