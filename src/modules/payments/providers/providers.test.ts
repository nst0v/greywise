import { afterEach, describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';

import { PaymentManager } from '../provider';
import { normalizedPaymentEventSchema } from '../types';

import { FakeProvider } from './fake';
import { GenericUaProvider } from './generic-ua';
import { hmac, decimalAmount, parseDecimalAmount } from './shared';
import { StripeProvider } from './stripe';
import { YooKassaProvider } from './yookassa';

import type { CheckoutIntent, NormalizedPaymentEvent } from '../types';

const intent: CheckoutIntent = {
  paymentId: 7,
  idempotencyKey: 'checkout-7',
  amount: 199,
  currency: 'EUR',
  description: 'Fan',
  returnUrl: 'http://localhost:3000/uk/checkout/result/7',
  customerEmail: 'fan@greywiese.invalid',
  recurring: true,
};
const event: NormalizedPaymentEvent = {
  eventId: 'purchase-7',
  provider: 'fake',
  paymentId: 7,
  providerPaymentId: 'fake_7',
  status: 'succeeded',
  amount: 199,
  currency: 'EUR',
};
const fake = new FakeProvider('secret-for-test');
const stripe = new StripeProvider('sk_test_example', 'whsec_example');
const yoo = new YooKassaProvider('123', 'test_example');
const stripePayment = {
  id: 'pi_example',
  amount: 199,
  currency: 'eur',
  status: 'succeeded',
  metadata: { paymentId: '7', source: 'renewal' },
  customer: 'cus_example',
  payment_method: 'pm_example',
  livemode: false,
};
const stripeSession = {
  id: 'cs_test_example',
  url: 'https://checkout.stripe.com/example',
  amount_total: 199,
  currency: 'eur',
  metadata: { paymentId: '7', source: 'checkout' },
  payment_status: 'paid',
  payment_intent: 'pi_example',
  livemode: false,
};
const yooPayment = {
  id: 'payment-7',
  status: 'succeeded',
  amount: { value: '199.00', currency: 'RUB' },
  test: true,
  metadata: { paymentId: '7' },
  confirmation: { confirmation_url: 'https://yookassa.ru/checkout/example' },
  payment_method: { id: 'method-7', saved: true },
};
function stripeRequest(object: unknown, type = 'payment_intent.succeeded', now = Date.now()) {
  const body = JSON.stringify({ id: 'evt_example', type, livemode: false, data: { object } });
  const timestamp = Math.floor(now / 1000);
  return new Request('http://localhost/webhook', {
    method: 'POST',
    body,
    headers: {
      'stripe-signature': `t=${timestamp},v1=${'0'.repeat(64)},v1=${hmac('whsec_example', `${timestamp}.${body}`)}`,
    },
  });
}
function yooRequest(type = 'payment.succeeded') {
  return new Request('http://localhost/webhook', {
    method: 'POST',
    body: JSON.stringify({
      type: 'notification',
      event: type,
      object: { id: 'payment-7', status: 'succeeded', amount: { value: '0.01', currency: 'RUB' } },
    }),
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('FakeProvider and provider selection', () => {
  it('creates stable local checkouts in every currency and honors the return language', async () => {
    for (const currency of ['EUR', 'RUB', 'UAH'] as const) {
      const first = await fake.createCheckout({ ...intent, currency });
      expect(first).toEqual(await fake.createCheckout({ ...intent, currency }));
      expect(first.checkoutUrl).toBe('http://localhost:3000/uk/checkout/fake/7');
    }
    expect(fake.supportsCurrency('USD')).toBe(false);
    expect(normalizedPaymentEventSchema.safeParse({ ...event, amount: 0 }).success).toBe(true);
    await expect(fake.createCheckout({ ...intent, amount: 1.99 })).rejects.toThrow();
  });
  it('verifies raw bytes, rejects changed signatures, stale timestamps and a mismatched provider', async () => {
    const signed = fake.signWebhook(event);
    expect(
      await fake.parseWebhook(new Request('http://localhost', { method: 'POST', ...signed })),
    ).toEqual(event);
    await expect(
      fake.parseWebhook(
        new Request('http://localhost', { method: 'POST', ...signed, body: `${signed.body} ` }),
      ),
    ).rejects.toMatchObject({ code: 'verification' });
    await expect(
      fake.parseWebhook(
        new Request('http://localhost', {
          method: 'POST',
          ...fake.signWebhook(event, Date.now() - 301_000),
        }),
      ),
    ).rejects.toMatchObject({ code: 'verification' });
    await expect(
      fake.parseWebhook(
        new Request('http://localhost', {
          method: 'POST',
          ...fake.signWebhook({ ...event, provider: 'stripe' }),
        }),
      ),
    ).rejects.toMatchObject({ code: 'validation' });
  });
  it('simulates saved-method renewal and an idempotent refund', async () => {
    const renewal = await fake.createSubscription({ ...intent, paymentMethodId: 'fake_method_7' });
    expect(renewal.event).toMatchObject({ status: 'succeeded', providerPaymentId: 'fake_7' });
    await expect(fake.createSubscription(intent)).rejects.toMatchObject({ code: 'validation' });
    const input = { ...intent, providerPaymentId: 'fake_7' };
    const result = await fake.refund(input);
    expect(result).toEqual(await fake.refund(input));
    expect(result.event?.status).toBe('refunded');
  });
  it('defaults all currencies to Fake, maps configured currencies, and rejects fake in live mode', () => {
    const manager = new PaymentManager({
      ...env,
      PAYMENTS_DEFAULT_PROVIDER: 'fake',
      PAYMENTS_MODE: 'test',
    });
    for (const currency of ['EUR', 'RUB', 'UAH'] as const)
      expect(manager.forCurrency(currency).name).toBe('fake');
    const configured = new PaymentManager({
      ...env,
      PAYMENTS_DEFAULT_PROVIDER: 'configured',
      PAYMENTS_MODE: 'test',
    });
    expect(configured.forCurrency('EUR').name).toBe('stripe');
    expect(configured.forCurrency('RUB').name).toBe('yookassa');
    expect(configured.forCurrency('UAH').name).toBe('genericUa');
    expect(() => new PaymentManager({ ...env, PAYMENTS_MODE: 'live' }).get('fake')).toThrow();
  });
});
describe('integer provider amounts', () => {
  it('round-trips the largest safe minor amount without floating point arithmetic', () => {
    for (const amount of [1, 199, 19900, Number.MAX_SAFE_INTEGER])
      expect(parseDecimalAmount(decimalAmount(amount))).toBe(amount);
    for (const value of ['1', '1.999', 'NaN', '90071992547409.92'])
      expect(() => parseDecimalAmount(value)).toThrow();
  });
});
describe('YooKassa trusted server verification', () => {
  it('ignores claimed webhook status and money and fetches the authoritative object', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(yooPayment));
    vi.stubGlobal('fetch', fetch);
    expect(await yoo.parseWebhook(yooRequest())).toMatchObject({
      eventId: 'payment.succeeded:payment-7',
      amount: 19900,
      paymentMethodId: 'method-7',
    });
    expect(fetch).toHaveBeenCalledWith(
      'https://api.yookassa.ru/v3/payments/payment-7',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ authorization: expect.stringMatching(/^Basic /u) }),
      }),
    );
  });
  it('rejects forged success against a pending object, wrong object and live/test mismatch', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ ...yooPayment, status: 'pending' })),
    );
    await expect(yoo.parseWebhook(yooRequest())).rejects.toMatchObject({ code: 'verification' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ ...yooPayment, id: 'other' })),
    );
    await expect(yoo.parseWebhook(yooRequest())).rejects.toMatchObject({ code: 'verification' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ ...yooPayment, test: false })),
    );
    await expect(yoo.parseWebhook(yooRequest())).rejects.toMatchObject({ code: 'verification' });
  });
  it('sends minor units as exact decimals, reuses the idempotency key and saves the method', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(yooPayment));
    vi.stubGlobal('fetch', fetch);
    const result = await yoo.createCheckout({ ...intent, currency: 'RUB', amount: 19900 });
    expect(result.event?.status).toBe('succeeded');
    expect(fetch).toHaveBeenCalledWith(
      'https://api.yookassa.ru/v3/payments',
      expect.objectContaining({
        headers: expect.objectContaining({ 'idempotence-key': 'checkout-7' }),
        body: expect.stringContaining('"save_payment_method":true'),
      }),
    );
    const options: unknown = fetch.mock.calls[0]?.[1];
    expect(options).toMatchObject({ body: expect.stringContaining('"value":"199.00"') });
    await expect(yoo.createCheckout(intent)).rejects.toMatchObject({ code: 'unsupported' });
  });
  it('verifies a full refund and rejects a partial refund as an access-revoking event', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({
            id: 'payment-7',
            payment_id: 'payment-7',
            amount: { value: '199.00', currency: 'RUB' },
            status: 'succeeded',
          }),
        )
        .mockResolvedValueOnce(Response.json(yooPayment)),
    );
    expect(await yoo.parseWebhook(yooRequest('refund.succeeded'))).toMatchObject({
      status: 'refunded',
      amount: 19900,
    });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({
            id: 'payment-7',
            payment_id: 'payment-7',
            amount: { value: '1.00', currency: 'RUB' },
            status: 'succeeded',
          }),
        )
        .mockResolvedValueOnce(Response.json(yooPayment)),
    );
    await expect(yoo.parseWebhook(yooRequest('refund.succeeded'))).rejects.toMatchObject({
      code: 'unsupported',
    });
  });
});
describe('Stripe hosted checkout and saved-method renewals', () => {
  it('uses hosted Checkout and never accepts card fields', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(stripeSession));
    vi.stubGlobal('fetch', fetch);
    expect(await stripe.createCheckout(intent)).toMatchObject({
      providerPaymentId: 'cs_test_example',
      checkoutUrl: 'https://checkout.stripe.com/example',
    });
    const input: unknown = fetch.mock.calls[0]?.[1];
    expect(input).toMatchObject({
      body: expect.stringContaining('setup_future_usage'),
      headers: expect.objectContaining({ 'idempotency-key': 'checkout-7' }),
    });
  });
  it('accepts a rotating signature, reads the saved method and keeps session identity stable', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ ...stripePayment, metadata: { paymentId: '7', source: 'checkout' } }),
        ),
    );
    expect(
      await stripe.parseWebhook(stripeRequest(stripeSession, 'checkout.session.completed')),
    ).toMatchObject({
      eventId: 'evt_example',
      providerPaymentId: 'cs_test_example',
      paymentMethodId: 'cus_example:pm_example',
      status: 'succeeded',
    });
  });
  it('rejects stale/invalid signatures and live events in test mode', async () => {
    await expect(
      stripe.parseWebhook(
        stripeRequest(stripePayment, 'payment_intent.succeeded', Date.now() - 301_000),
      ),
    ).rejects.toMatchObject({ code: 'verification' });
    const invalid = stripeRequest(stripePayment);
    invalid.headers.set('stripe-signature', 't=0,v1=bad');
    await expect(stripe.parseWebhook(invalid)).rejects.toMatchObject({ code: 'verification' });
    await expect(
      stripe.parseWebhook(stripeRequest({ ...stripePayment, livemode: true })),
    ).rejects.toMatchObject({ code: 'verification' });
  });
  it('normalizes declined off-session charges instead of retrying another charge', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { error: { payment_intent: { ...stripePayment, status: 'requires_payment_method' } } },
          { status: 402 },
        ),
      );
    vi.stubGlobal('fetch', fetch);
    const result = await stripe.createSubscription({
      ...intent,
      paymentMethodId: 'cus_example:pm_example',
    });
    expect(result.event).toMatchObject({ status: 'failed', providerPaymentId: 'pi_example' });
    expect(fetch).toHaveBeenCalledWith(
      'https://api.stripe.com/v1/payment_intents',
      expect.objectContaining({
        body: expect.stringContaining('allowed_payment_method_types%5B0%5D=card'),
      }),
    );
    await expect(
      stripe.createSubscription({ ...intent, paymentMethodId: 'plain-card-number' }),
    ).rejects.toMatchObject({ code: 'validation' });
  });
  it('ignores initial PaymentIntent duplicates and unrelated signed events', async () => {
    await expect(
      stripe.parseWebhook(
        stripeRequest({ ...stripePayment, metadata: { paymentId: '7', source: 'checkout' } }),
      ),
    ).rejects.toMatchObject({ code: 'unsupported' });
    await expect(stripe.parseWebhook(stripeRequest({}, 'customer.created'))).rejects.toMatchObject({
      code: 'unsupported',
    });
  });
});
describe('UA provider reservation', () => {
  it('advertises UAH but fails closed until concrete integration exists', async () => {
    const ua = new GenericUaProvider();
    expect(ua.supportsCurrency('UAH')).toBe(true);
    expect(ua.supportsCurrency('EUR')).toBe(false);
    await expect(ua.createCheckout({ ...intent, currency: 'UAH' })).rejects.toMatchObject({
      code: 'configuration',
    });
  });
});
