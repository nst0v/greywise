import { describe, expect, it } from 'vitest';

import { dropOpensAt } from './policy';
import { addressSchema, cartChangeSchema, shopCheckoutSchema } from './schema';
import { deliveryProviders } from './shipping';

describe('shop trust boundaries', () => {
  it('validates country postal codes independently of the interface language', () => {
    for (const [country, postalCode] of [
      ['RU', '123456'],
      ['UA', '01234'],
      ['DE', '12345'],
      ['PL', '12-345'],
    ]) {
      expect(
        addressSchema.safeParse({ country, postalCode, city: 'Тестове місто', street: 'Вулиця 1' })
          .success,
      ).toBe(true);
      expect(
        addressSchema.safeParse({
          country,
          postalCode: 'wrong',
          city: 'Тестове місто',
          street: 'Вулиця 1',
        }).success,
      ).toBe(false);
    }
  });
  it('requires consent, bounded quantities and an address for carriers', () => {
    const checkout = {
      currency: 'EUR',
      locale: 'ru',
      idempotencyKey: '019a3987-00bc-7000-8000-000000000001',
      contact: { name: 'Тестовый участник', email: 'fan@example.invalid' },
      shippingMethod: 'pickup',
      consent: true,
    };
    expect(shopCheckoutSchema.safeParse(checkout).success).toBe(true);
    expect(shopCheckoutSchema.safeParse({ ...checkout, consent: false }).success).toBe(false);
    expect(shopCheckoutSchema.safeParse({ ...checkout, shippingMethod: 'cdek' }).success).toBe(
      false,
    );
    expect(
      cartChangeSchema.safeParse({ productId: 1, sku: 's', qty: 100, currency: 'EUR' }).success,
    ).toBe(false);
    expect(
      deliveryProviders
        .filter((provider) => provider.quote('EUR').available)
        .map((provider) => provider.id),
    ).toEqual(['pickup']);
  });
  it('opens the VIP window before the public drop using paid entitlement only', () => {
    const drop = { isDrop: true, dropAt: '2030-01-01T12:00:00Z', vipEarlyAccessMinutes: 30 };
    expect(dropOpensAt(drop, true)).toBe(Date.parse('2030-01-01T11:30:00Z'));
    expect(dropOpensAt(drop, false)).toBe(Date.parse(drop.dropAt));
  });
});
