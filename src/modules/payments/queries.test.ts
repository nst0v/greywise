import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as flags from '@/config/features';
import { AuthError } from '@/modules/auth/errors';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  find: vi.fn(),
  findByID: vi.fn(),
  user: vi.fn(),
  product: vi.fn(),
  request: vi.fn(),
}));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: async () => ({ auth: mocks.auth, find: mocks.find }),
}));
vi.mock('@/modules/auth/guards', () => ({ requireUser: mocks.user }));
vi.mock('./checkout', () => ({ resolveProduct: mocks.product }));
vi.mock('payload', () => ({ createLocalReq: mocks.request }));

import {
  checkoutQuery,
  getBilling,
  getCheckoutItem,
  getMyCourses,
  getOwnPayment,
  getPaymentViewer,
  getPricing,
} from './queries';

const headers = new Headers({ cookie: 'synthetic-session' });
const viewer = { id: 7, currency: 'RUB', timezone: 'Europe/Kyiv' };
const req = { user: viewer };
const payload = { find: mocks.find, findByID: mocks.findByID };
const query = () => checkoutQuery.parse({ productId: 42, currency: 'EUR' });
const at = '2040-01-16T00:00:00.000Z';
const subscription = () => ({
  plan: { id: 1, level: 1 },
  currency: 'EUR',
  interval: 'month',
  amount: 1000,
  currentPeriodStart: '2040-01-01T00:00:00.000Z',
  currentPeriodEnd: '2040-01-31T00:00:00.000Z',
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(at));
  mocks.auth.mockResolvedValue({ user: viewer });
  mocks.user.mockResolvedValue({ payload, user: viewer, req });
  mocks.request.mockResolvedValue(req);
  mocks.product.mockResolvedValue({
    amount: 2000,
    title: 'Встреча после песни',
    plan: { level: 2 },
  });
  mocks.find.mockResolvedValue({ docs: [], hasNextPage: false });
  mocks.findByID.mockResolvedValue({ id: 42, amount: 2000, currency: 'EUR' });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('checkout projections and ownership', () => {
  it('shows only active localized named plans, with guest EUR and member currency defaults', async () => {
    mocks.find.mockResolvedValue({
      docs: [{ id: 1, name: 'Песня' }, { id: 2, name: ' ' }, { id: 3 }],
    });
    mocks.auth.mockResolvedValueOnce({ user: null });
    expect(await getPricing('uk', headers)).toEqual({
      plans: [{ id: 1, name: 'Песня' }],
      currency: 'EUR',
    });
    expect((await getPricing('ru', headers)).currency).toBe('RUB');
    expect(mocks.find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        collection: 'plans',
        overrideAccess: false,
        fallbackLocale: false,
        locale: 'ru',
        limit: 100,
        where: { isActive: { equals: true } },
      }),
    );
  });

  it('quotes explicit currency and tariff without trusting an unsigned URL amount', async () => {
    mocks.product.mockResolvedValueOnce({ amount: 1500, title: 'Курс о песне', tariffId: 'paper' });
    expect(
      await getCheckoutItem('uk', { ...query(), kind: 'course', tariff: 'paper' }, headers),
    ).toEqual({
      kind: 'course',
      productId: 42,
      currency: 'EUR',
      interval: 'month',
      upgrade: false,
      title: 'Курс о песне',
      tariffId: 'paper',
      amount: 1500,
    });
    expect(mocks.product).toHaveBeenCalledWith(
      req,
      expect.objectContaining({ currency: 'EUR', tariffId: 'paper', gift: false, locale: 'uk' }),
    );
  });

  it('uses the saved currency, then EUR when neither URL nor profile supplies one', async () => {
    expect(
      (await getCheckoutItem('ru', { ...query(), currency: undefined }, headers))?.currency,
    ).toBe('RUB');
    mocks.user.mockResolvedValueOnce({ payload, user: { id: 7 }, req });
    expect(
      (await getCheckoutItem('ru', { ...query(), currency: undefined }, headers))?.currency,
    ).toBe('EUR');
  });

  it('prorates a valid upgrade against the current member period and access-enforced query', async () => {
    mocks.find.mockResolvedValueOnce({ docs: [subscription()] });
    expect((await getCheckoutItem('ru', { ...query(), upgrade: '1' }, headers))?.amount).toBe(500);
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'subscriptions',
        req,
        overrideAccess: false,
        limit: 1,
        where: {
          user: { equals: 7 },
          status: { equals: 'active' },
          currentPeriodEnd: { greater_than: at },
        },
      }),
    );
  });

  it.each([
    null,
    { ...subscription(), plan: 1 },
    { ...subscription(), plan: null },
    { ...subscription(), plan: { level: 2 } },
    { ...subscription(), currency: 'UAH' },
    { ...subscription(), interval: 'year' },
    { ...subscription(), currentPeriodStart: null },
    { ...subscription(), currentPeriodEnd: null },
  ])('refuses an upgrade without a compatible current paid plan: %j', async (current) => {
    mocks.find.mockResolvedValueOnce({ docs: current ? [current] : [] });
    expect(await getCheckoutItem('ru', { ...query(), upgrade: '1' }, headers)).toBeNull();
  });

  it('never obtains another member payment with an access override', async () => {
    await getOwnPayment(42, headers);
    expect(mocks.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'payments',
        id: 42,
        req,
        overrideAccess: false,
        depth: 0,
      }),
    );
    const options = mocks.findByID.mock.calls[0]?.[0] as { select: Record<string, boolean> };
    expect(options.select).not.toHaveProperty('payload');
    expect(options.select).not.toHaveProperty('idempotencyKey');
  });

  it('requires a current authenticated member before private projections', async () => {
    mocks.user.mockRejectedValue(new AuthError('credentials', 401));
    await expect(getPaymentViewer(headers)).rejects.toMatchObject({ status: 401 });
    await expect(getOwnPayment(42, headers)).rejects.toMatchObject({ status: 401 });
    await expect(getCheckoutItem('ru', query(), headers)).rejects.toMatchObject({ status: 401 });
    expect(mocks.findByID).not.toHaveBeenCalled();
    expect(mocks.product).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'paginates billing and respects the gift deployment ceiling (%s)',
    async (gifts) => {
      vi.spyOn(flags, 'isEnabled').mockImplementation(
        (name) => name === 'giftSubscriptions' && gifts,
      );
      mocks.find.mockImplementation(async ({ collection }: { collection: string }) => ({
        docs: collection === 'plans' ? [{ id: 2, name: 'Песня' }] : [{ id: 10 }],
        hasNextPage: true,
      }));
      const result = await getBilling('uk', headers, 3);
      expect(result).toMatchObject({
        timezone: 'Europe/Kyiv',
        page: 3,
        hasNextPage: true,
        gifts: gifts ? [{ id: 10 }] : [],
      });
      expect(mocks.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'payments',
          req,
          user: viewer,
          overrideAccess: false,
          page: 3,
          limit: 10,
          where: { user: { equals: 7 } },
        }),
      );
      expect(mocks.find.mock.calls.some((call) => call[0].collection === 'giftSubscriptions')).toBe(
        gifts,
      );
    },
  );

  it('uses UTC as an absent timezone fallback and bounds private course grants by their dates', async () => {
    mocks.user.mockResolvedValue({ payload, user: { id: 7 }, req });
    expect((await getBilling('ru', headers, 1)).timezone).toBe('UTC');
    await getMyCourses('uk', headers, 2);
    expect(mocks.request).toHaveBeenCalledWith({ user: { id: 7 }, locale: 'uk' }, payload);
    expect(mocks.find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        collection: 'courseEnrollments',
        req,
        overrideAccess: false,
        page: 2,
        limit: 12,
        where: {
          and: [
            { user: { equals: 7 } },
            { grantedAt: { less_than_equal: at } },
            { or: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than: at } }] },
          ],
        },
      }),
    );
  });
});
