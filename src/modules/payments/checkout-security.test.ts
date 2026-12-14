import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  policy: vi.fn(),
  hasCourse: vi.fn(),
  level: vi.fn(),
  quote: vi.fn(),
  promo: vi.fn(),
  provider: vi.fn(),
  event: vi.fn(),
}));
vi.mock('@/config/features', () => ({ isEnabled: mocks.enabled }));
vi.mock('@/modules/settings/runtime', () => ({ getSitePolicy: mocks.policy }));
vi.mock('@/modules/entitlements', () => ({ hasCourse: mocks.hasCourse, getLevel: mocks.level }));
vi.mock('./orders', () => ({ quoteOrder: mocks.quote }));
vi.mock('./promos', () => ({ reservePromo: mocks.promo }));
vi.mock('./webhooks', () => ({ storeVerifiedEvent: mocks.event }));
vi.mock('./provider', () => ({
  paymentManager: {
    forCurrency: () => ({ name: 'stripe' }),
    get: () => ({ createCheckout: mocks.provider }),
  },
}));
vi.mock('./transaction', () => ({
  relationId: (value: number | { id: number }) => (typeof value === 'number' ? value : value.id),
  paymentTransaction: async (
    payload: unknown,
    user: unknown,
    run: (req: unknown, db: unknown) => Promise<unknown>,
  ) => run({ payload, user }, {}),
}));
vi.mock('@/lib/env', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/env')>();
  return { ...original, env: { ...original.env, PAYMENTS_MODE: 'test' } };
});

import { env } from '@/lib/env';

import { openProviderCheckout, resolveProduct, startCheckout } from './checkout';
import { checkoutSchema } from './schema';

import type { Payment, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

type Row = Record<string, unknown> & { id: number };
type Options = {
  collection: string;
  id?: number;
  data?: Record<string, unknown>;
  where?: Record<string, unknown>;
};
const viewer = { id: 7, email: 'synthetic@example.invalid', roles: ['fan'] } as unknown as User;
const input = () =>
  checkoutSchema.parse({
    kind: 'subscription',
    productId: 42,
    currency: 'EUR',
    locale: 'uk',
    idempotencyKey: '11111111-1111-4111-8111-111111111111',
  });
const metadata = () => ({
  kind: 'subscription',
  productId: 42,
  interval: 'month',
  title: 'Песня после встречи',
  locale: 'uk',
  baseAmount: 1000,
  gift: false,
});
const payment = (patch: Record<string, unknown> = {}) =>
  ({
    id: 100,
    user: 7,
    status: 'pending',
    amount: 1000,
    currency: 'EUR',
    provider: 'stripe',
    idempotencyKey: 'hashed-key',
    payload: metadata(),
    ...patch,
  }) as unknown as Payment;
function fixture() {
  const plan: Row = {
    id: 42,
    name: 'Песня после встречи',
    level: 2,
    isActive: true,
    prices: [{ currency: 'EUR', interval: 'month', amount: 1000 }],
  };
  const course: Row = {
    id: 42,
    title: 'Курс о песне',
    nativeCheckoutEnabled: true,
    status: 'available',
    _status: 'published',
    minLevelDiscount: 2,
    tariffs: [
      {
        id: 'paper',
        name: 'Бумага',
        status: 'available',
        seatsLeft: 3,
        prices: [{ currency: 'EUR', amount: 1000, vipAmount: 800 }],
      },
    ],
  };
  const order: Row = {
    id: 42,
    user: { id: 7 },
    number: 'TEST-42',
    status: 'pending',
    currency: 'EUR',
    cart: 3,
    reservationExpiresAt: '2040-01-03T00:00:00Z',
  };
  let existing: Row | undefined;
  let pending: Row | undefined;
  let current: Row | undefined;
  let pendingCount = 0;
  const created: Row[] = [];
  const find = vi.fn(async (options: Options) => {
    if (options.collection === 'subscriptions') return { docs: current ? [current] : [] };
    return {
      docs: options.where?.idempotencyKey ? (existing ? [existing] : []) : pending ? [pending] : [],
    };
  });
  const findByID = vi.fn(async (options: Options) =>
    options.collection === 'plans' ? plan : options.collection === 'courses' ? course : order,
  );
  const count = vi.fn(async () => ({ totalDocs: pendingCount }));
  const create = vi.fn(async (options: Options) => {
    const row = { ...options.data, id: options.collection === 'subscriptions' ? 50 : 100 };
    if (options.collection === 'payments') created.push(row);
    return row;
  });
  const update = vi.fn(async (options: Options) => ({ id: options.id, ...options.data }));
  const payload = { find, findByID, count, create, update } as unknown as Payload;
  const req = { payload, user: viewer } as unknown as PayloadRequest;
  return {
    payload,
    req,
    plan,
    course,
    order,
    created,
    find,
    findByID,
    count,
    create,
    update,
    existing: (value: Row | undefined) => {
      existing = value;
    },
    pending: (value: Row | undefined) => {
      pending = value;
    },
    current: (value: Row | undefined) => {
      current = value;
    },
    pendingCount: (value: number) => {
      pendingCount = value;
    },
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2040-01-02T00:00:00Z'));
  Reflect.set(env, 'PAYMENTS_MODE', 'test');
  mocks.enabled.mockReturnValue(true);
  mocks.policy.mockResolvedValue({
    maintenanceMode: false,
    features: { vip: true, courses: true, shop: true },
  });
  mocks.hasCourse.mockResolvedValue(false);
  mocks.level.mockResolvedValue(0);
  mocks.quote.mockResolvedValue({ total: 1300, reservationExpiresAt: '2040-01-03T00:00:00Z' });
  mocks.promo.mockResolvedValue({ amount: 700, promoId: 9 });
  mocks.provider.mockResolvedValue({
    providerPaymentId: 'cs_synthetic',
    checkoutUrl: 'https://checkout.stripe.com/synthetic',
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('checkout product prices remain server-authoritative', () => {
  it.each(['subscription', 'course', 'order'] as const)(
    'rejects maintenance and disabled runtime features for %s before reading products',
    async (kind) => {
      const test = fixture();
      mocks.policy.mockResolvedValueOnce({
        maintenanceMode: true,
        features: { vip: true, courses: true, shop: true },
      });
      await expect(resolveProduct(test.req, { ...input(), kind })).rejects.toMatchObject({
        code: 'disabled',
        status: 404,
      });
      const feature = kind === 'subscription' ? 'vip' : kind === 'course' ? 'courses' : 'shop';
      mocks.policy.mockResolvedValueOnce({
        maintenanceMode: false,
        features: { [feature]: false },
      });
      await expect(resolveProduct(test.req, { ...input(), kind })).rejects.toMatchObject({
        code: 'disabled',
      });
      expect(test.findByID).not.toHaveBeenCalled();
    },
  );
  it.each(['subscription', 'course', 'order'] as const)(
    'honors deployment feature ceilings for %s',
    async (kind) => {
      const test = fixture();
      mocks.enabled.mockReturnValue(false);
      await expect(resolveProduct(test.req, { ...input(), kind })).rejects.toMatchObject({
        code: 'disabled',
      });
      expect(test.findByID).not.toHaveBeenCalled();
    },
  );
  it.each(['course', 'order'] as const)(
    'never permits a gift flag to bypass %s ownership',
    async (kind) => {
      const test = fixture();
      await expect(
        resolveProduct(test.req, { ...input(), kind, gift: true }),
      ).rejects.toMatchObject({ code: 'disabled' });
      expect(test.findByID).not.toHaveBeenCalled();
    },
  );
  it('respects disabled gift subscriptions separately from ordinary VIP checkout', async () => {
    const test = fixture();
    mocks.enabled.mockImplementation((name: string) => name !== 'giftSubscriptions');
    await expect(resolveProduct(test.req, { ...input(), gift: true })).rejects.toMatchObject({
      code: 'disabled',
    });
  });
  it.each([
    { isActive: false },
    { level: 0 },
    { prices: [] },
    { prices: [{ currency: 'RUB', interval: 'month', amount: 1000 }] },
    { prices: [{ currency: 'EUR', interval: 'year', amount: 1000 }] },
  ])('refuses an unavailable plan or wrong price row: %j', async (patch) => {
    const test = fixture();
    Object.assign(test.plan, patch);
    await expect(resolveProduct(test.req, input())).rejects.toMatchObject({
      code: 'missing',
      status: 404,
    });
  });
  it('reads a plan under the viewer access and exact requested locale', async () => {
    const test = fixture();
    expect(await resolveProduct(test.req, input())).toMatchObject({
      amount: 1000,
      title: 'Песня после встречи',
    });
    expect(test.findByID).toHaveBeenCalledWith({
      collection: 'plans',
      id: 42,
      req: test.req,
      overrideAccess: false,
      depth: 0,
      locale: 'uk',
    });
  });
  it.each([
    { nativeCheckoutEnabled: false },
    { status: 'closed' },
    { _status: 'draft' },
    { tariffs: [] },
    { tariffs: [{ id: 'paper', status: 'soldOut' }] },
    { tariffs: [{ id: 'paper', status: 'available', seatsLeft: 0 }] },
    {
      tariffs: [{ id: 'paper', status: 'available', prices: [{ currency: 'RUB', amount: 1000 }] }],
    },
  ])('does not sell an unavailable course tariff: %j', async (patch) => {
    const test = fixture();
    Object.assign(test.course, patch);
    await expect(
      resolveProduct(test.req, { ...input(), kind: 'course', tariffId: 'paper' }),
    ).rejects.toMatchObject({ code: 'missing' });
  });
  it('does not charge twice for an already entitled course', async () => {
    const test = fixture();
    mocks.hasCourse.mockResolvedValue(true);
    await expect(resolveProduct(test.req, { ...input(), kind: 'course' })).rejects.toMatchObject({
      code: 'conflict',
      status: 409,
    });
  });
  it.each([
    [0, 1000],
    [1, 1000],
    [2, 800],
  ])('uses the server VIP tier %s to quote %s minor units', async (level, amount) => {
    const test = fixture();
    mocks.level.mockResolvedValue(level);
    expect(
      await resolveProduct(test.req, { ...input(), kind: 'course', tariffId: 'paper' }),
    ).toEqual({ title: 'Курс о песне · Бумага', amount, tariffId: 'paper' });
  });
  it.each([
    { user: 8 },
    { status: 'paid' },
    { currency: 'RUB' },
    { cart: null },
    { reservationExpiresAt: null },
    { reservationExpiresAt: '2040-01-01T23:59:59Z' },
  ])('refuses a stale, foreign or mismatched order: %j', async (patch) => {
    const test = fixture();
    Object.assign(test.order, patch);
    await expect(resolveProduct(test.req, { ...input(), kind: 'order' })).rejects.toMatchObject({
      code: 'conflict',
      status: 409,
    });
    expect(mocks.quote).not.toHaveBeenCalled();
  });
  it('requires an authenticated owner and re-quotes a current reserved order', async () => {
    const test = fixture();
    await expect(
      resolveProduct({ ...test.req, user: null } as PayloadRequest, { ...input(), kind: 'order' }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(await resolveProduct(test.req, { ...input(), kind: 'order' })).toEqual({
      title: 'TEST-42',
      amount: 1300,
      orderData: { total: 1300, reservationExpiresAt: '2040-01-03T00:00:00Z' },
    });
    expect(mocks.quote).toHaveBeenCalledWith(test.req, test.order);
  });
  it.each(['flag', 'live'] as const)(
    'blocks course quotes and existing checkout reuse with a disabled %s boundary',
    async (kind) => {
      const test = fixture();
      const course = { ...input(), kind: 'course' as const, tariffId: 'paper' };
      if (kind === 'flag') mocks.enabled.mockImplementation((name: string) => name !== 'courses');
      else Reflect.set(env, 'PAYMENTS_MODE', 'live');
      const disabled = { code: 'disabled', status: 404 };
      await expect(resolveProduct(test.req, course)).rejects.toMatchObject(disabled);
      await expect(startCheckout(test.payload, viewer, course)).rejects.toMatchObject(disabled);
      expect(test.findByID).not.toHaveBeenCalled();
      expect(test.find).not.toHaveBeenCalled();
      expect(mocks.provider).not.toHaveBeenCalled();
    },
  );
  it.each(['flag', 'live'] as const)(
    'does not open order checkout with a disabled %s boundary',
    async (kind) => {
      const test = fixture();
      if (kind === 'flag')
        mocks.enabled.mockImplementation((name: string) => name !== 'shopCheckout');
      else Reflect.set(env, 'PAYMENTS_MODE', 'live');
      await expect(resolveProduct(test.req, { ...input(), kind: 'order' })).rejects.toMatchObject({
        code: 'disabled',
      });
      await expect(
        startCheckout(test.payload, viewer, { ...input(), kind: 'order' }),
      ).rejects.toMatchObject({ code: 'disabled' });
    },
  );
});

describe('checkout identity and idempotency', () => {
  it.each([
    { amount: 1 },
    { user: 8 },
    { provider: 'fake' },
    { status: 'succeeded' },
    { checkoutUrl: 'https://outside.invalid' },
  ])('rejects payment field injection %j before persistence', async (extra) => {
    const test = fixture();
    await expect(
      startCheckout(test.payload, viewer, { ...input(), ...extra }),
    ).rejects.toMatchObject({ code: 'validation' });
    expect(test.find).not.toHaveBeenCalled();
    expect(mocks.provider).not.toHaveBeenCalled();
  });
  it('reuses the same member nonce only for the same product intent', async () => {
    const test = fixture();
    await startCheckout(test.payload, viewer, input());
    const stored = test.created[0];
    if (!stored) throw new Error('Missing fixture payment');
    test.existing({ ...stored, status: 'succeeded' });
    expect((await startCheckout(test.payload, viewer, input())).paymentId).toBe(100);
    await expect(
      startCheckout(test.payload, viewer, { ...input(), currency: 'RUB' }),
    ).rejects.toMatchObject({ code: 'conflict', status: 409 });
    expect(test.created).toHaveLength(1);
    expect(test.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          user: { equals: 7 },
          idempotencyKey: { equals: expect.stringMatching(/^[a-f0-9]{64}$/u) },
        },
      }),
    );
  });
  it('reuses an unexpired pending intent even when the browser supplies a fresh nonce', async () => {
    const test = fixture();
    await startCheckout(test.payload, viewer, input());
    const stored = test.created[0];
    if (!stored) throw new Error('Missing fixture payment');
    test.pending({ ...stored, checkoutUrl: 'https://checkout.stripe.com/existing' });
    expect(
      await startCheckout(test.payload, viewer, {
        ...input(),
        idempotencyKey: '22222222-2222-4222-8222-222222222222',
      }),
    ).toMatchObject({ paymentId: 100, url: 'https://checkout.stripe.com/existing' });
    expect(test.created).toHaveLength(1);
  });
  it('namespaces the same browser nonce by member and derives the amount from the plan', async () => {
    const first = fixture();
    const second = fixture();
    await startCheckout(first.payload, viewer, input());
    await startCheckout(second.payload, { ...viewer, id: 8 }, input());
    expect(first.created[0]?.idempotencyKey).not.toBe(second.created[0]?.idempotencyKey);
    expect(first.created[0]).toMatchObject({
      user: 7,
      amount: 1000,
      subscription: 50,
      currency: 'EUR',
      status: 'pending',
      payload: { baseAmount: 1000, title: 'Песня после встречи' },
    });
  });
  it('rejects a second pending subscription before another provider charge', async () => {
    const test = fixture();
    test.pendingCount(1);
    await expect(startCheckout(test.payload, viewer, input())).rejects.toMatchObject({
      code: 'conflict',
    });
    expect(mocks.provider).not.toHaveBeenCalled();
  });
  it('requires a current subscription before granting an upgrade', async () => {
    const test = fixture();
    await expect(
      startCheckout(test.payload, viewer, { ...input(), upgrade: true }),
    ).rejects.toMatchObject({ code: 'conflict' });
  });
  it.each([
    { upgrade: false },
    { status: 'canceled' },
    { plan: 40 },
    { plan: { id: 40, level: 2 } },
    { currency: 'RUB' },
    { interval: 'year' },
    { currentPeriodStart: null },
    { currentPeriodEnd: null },
  ])('does not turn a non-upgradable subscription into a new charge: %j', async (patch) => {
    const test = fixture();
    const { upgrade = true, ...subscriptionPatch } = patch;
    test.current({
      id: 60,
      plan: { id: 40, level: 1 },
      currency: 'EUR',
      interval: 'month',
      amount: 500,
      status: 'active',
      currentPeriodStart: '2040-01-01T00:00:00Z',
      currentPeriodEnd: '2040-01-31T00:00:00Z',
      ...subscriptionPatch,
    });
    await expect(
      startCheckout(test.payload, viewer, { ...input(), upgrade }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(mocks.provider).not.toHaveBeenCalled();
  });
  it('blocks a duplicate upgrade already pending for the current subscription', async () => {
    const test = fixture();
    test.current({
      id: 60,
      plan: { id: 40, level: 1 },
      currency: 'EUR',
      interval: 'month',
      amount: 500,
      status: 'active',
      currentPeriodStart: '2040-01-01T00:00:00Z',
      currentPeriodEnd: '2040-01-31T00:00:00Z',
    });
    test.count.mockResolvedValueOnce({ totalDocs: 0 }).mockResolvedValueOnce({ totalDocs: 1 });
    await expect(
      startCheckout(test.payload, viewer, { ...input(), upgrade: true }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(mocks.provider).not.toHaveBeenCalled();
  });
  it('quotes only the remaining upgrade difference and reuses the existing subscription', async () => {
    const test = fixture();
    test.current({
      id: 60,
      plan: { id: 40, level: 1 },
      currency: 'EUR',
      interval: 'month',
      amount: 500,
      status: 'active',
      currentPeriodStart: '2040-01-01T00:00:00Z',
      currentPeriodEnd: '2040-01-31T00:00:00Z',
    });
    await startCheckout(test.payload, viewer, { ...input(), upgrade: true });
    expect(test.created[0]).toMatchObject({
      subscription: 60,
      payload: {
        upgradeFrom: 60,
        baseAmount: 1000,
        periodStart: '2040-01-01T00:00:00Z',
        periodEnd: '2040-01-31T00:00:00Z',
      },
    });
    expect(Number(test.created[0]?.amount)).toBeGreaterThan(0);
    expect(Number(test.created[0]?.amount)).toBeLessThan(500);
    expect(
      test.create.mock.calls.filter((call) => call[0].collection === 'subscriptions'),
    ).toHaveLength(0);
  });
  it('uses the existing scheduled plan and interval for a past-due renewal', async () => {
    const test = fixture();
    test.current({
      id: 60,
      plan: 40,
      nextPlan: { id: 42 },
      currency: 'EUR',
      interval: 'year',
      nextInterval: 'month',
      status: 'pastDue',
      currentPeriodEnd: '2040-01-01T00:00:00Z',
    });
    await startCheckout(test.payload, viewer, input());
    expect(test.created[0]).toMatchObject({
      subscription: 60,
      amount: 1000,
      payload: { periodStart: '2040-01-01T00:00:00.000Z', periodEnd: '2040-02-01T00:00:00.000Z' },
    });
  });
  it('does not reserve a personal subscription when buying a gift', async () => {
    const test = fixture();
    await startCheckout(test.payload, viewer, { ...input(), gift: true });
    expect(test.count).not.toHaveBeenCalled();
    expect(test.create.mock.calls.some((call) => call[0].collection === 'subscriptions')).toBe(
      false,
    );
    expect(mocks.provider).toHaveBeenCalledWith(expect.objectContaining({ recurring: false }));
  });
  it('uses the reserved promo amount while retaining the original product price', async () => {
    const test = fixture();
    await startCheckout(test.payload, viewer, { ...input(), promoCode: 'SONG' });
    expect(mocks.promo).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'SONG',
      1000,
      'EUR',
      42,
    );
    expect(test.created[0]).toMatchObject({
      amount: 700,
      payload: { baseAmount: 1000, promoId: 9 },
    });
  });
  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'does not persist an unsafe computed amount %s',
    async (amount) => {
      const test = fixture();
      mocks.promo.mockResolvedValue({ amount, promoId: 9 });
      await expect(
        startCheckout(test.payload, viewer, { ...input(), promoCode: 'SONG' }),
      ).rejects.toMatchObject({ code: 'validation' });
      expect(test.created).toHaveLength(0);
      expect(mocks.provider).not.toHaveBeenCalled();
    },
  );
});

describe('opening provider checkout keeps trusted identity and local result redirects', () => {
  it.each(['succeeded', 'failed', 'refunded'] as const)(
    'returns a local %s result without creating another hosted payment',
    async (status) => {
      const test = fixture();
      const result = await openProviderCheckout(test.payload, viewer, payment({ status }));
      const target = new URL(result.url);
      expect(target.origin).toBe(new URL(env.NEXT_PUBLIC_SITE_URL).origin);
      expect(target.pathname).toBe(`/uk/checkout/${status === 'succeeded' ? 'success' : 'failed'}`);
      expect(target.searchParams.get('payment')).toBe('100');
      expect(mocks.provider).not.toHaveBeenCalled();
    },
  );
  it('reuses a persisted hosted checkout instead of charging again', async () => {
    const test = fixture();
    expect(
      await openProviderCheckout(
        test.payload,
        viewer,
        payment({ checkoutUrl: 'https://checkout.stripe.com/existing' }),
      ),
    ).toEqual({ ok: true, paymentId: 100, url: 'https://checkout.stripe.com/existing' });
    expect(mocks.provider).not.toHaveBeenCalled();
    expect(test.update).not.toHaveBeenCalled();
  });
  it('passes only trusted amounts, customer identity and a bounded description to the provider', async () => {
    const test = fixture();
    await openProviderCheckout(
      test.payload,
      viewer,
      payment({ payload: { ...metadata(), title: 'а'.repeat(200) } }),
    );
    expect(mocks.provider).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 100,
        amount: 1000,
        customerEmail: viewer.email,
        idempotencyKey: 'hashed-key',
        description: 'а'.repeat(128),
        recurring: true,
        returnUrl: `${env.NEXT_PUBLIC_SITE_URL}/uk/checkout/pending?payment=100`,
      }),
    );
    expect(test.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'payments',
        id: 100,
        data: {
          providerPaymentId: 'cs_synthetic',
          checkoutUrl: 'https://checkout.stripe.com/synthetic',
        },
      }),
    );
  });
  it('routes a complimentary checkout through the verified event ledger without an external charge', async () => {
    const test = fixture();
    await openProviderCheckout(
      test.payload,
      viewer,
      payment({ amount: 0, provider: 'fake', payload: { ...metadata(), baseAmount: 0 } }),
    );
    expect(mocks.provider).not.toHaveBeenCalled();
    expect(mocks.event).toHaveBeenCalledWith(
      test.payload,
      expect.objectContaining({
        eventId: 'complimentary-100',
        providerPaymentId: 'complimentary-100',
        paymentId: 100,
        amount: 0,
        status: 'succeeded',
        provider: 'fake',
      }),
      { source: 'complimentary' },
    );
  });
});
