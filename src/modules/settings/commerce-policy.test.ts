import { expect, it, vi } from 'vitest';

const policy = vi.hoisted(() => ({
  value: { maintenanceMode: false, features: { vip: false, courses: true, shop: true } },
}));
vi.mock('@/modules/settings/runtime', () => ({ getSitePolicy: async () => policy.value }));

import { resolveProduct } from '@/modules/payments/checkout';

import type { PayloadRequest } from 'payload';

it('prevents new checkout for disabled sections and during maintenance before reading private product data', async () => {
  const findByID = vi.fn();
  const req = { payload: { findByID } } as unknown as PayloadRequest;
  const input = {
    kind: 'subscription',
    productId: 1,
    currency: 'EUR',
    interval: 'month',
    locale: 'ru',
    gift: false,
  } as const;
  await expect(resolveProduct(req, input)).rejects.toMatchObject({ status: 404 });
  policy.value = { maintenanceMode: true, features: { vip: true, courses: true, shop: true } };
  await expect(resolveProduct(req, input)).rejects.toMatchObject({ status: 404 });
  expect(findByID).not.toHaveBeenCalled();
});
