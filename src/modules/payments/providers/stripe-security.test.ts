import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hmac } from './shared';
import { StripeProvider } from './stripe';

import type { CheckoutIntent } from '../types';

const secret = 'whsec_synthetic_boundary_test';
const now = new Date('2040-01-02T03:04:05Z');
const provider = () => new StripeProvider('sk_test_synthetic', secret);
const intent = (): CheckoutIntent => ({
  paymentId: 7,
  idempotencyKey: 'checkout-7',
  amount: 199,
  currency: 'EUR',
  description: 'Песня после встречи',
  returnUrl: 'https://portal.example.invalid/uk/checkout/pending?payment=7',
  customerEmail: 'synthetic@example.invalid',
  recurring: true,
  paymentMethodId: 'cus_synthetic:pm_synthetic',
});
const payment = () => ({
  id: 'pi_synthetic',
  amount: 199,
  currency: 'eur',
  status: 'succeeded',
  metadata: { paymentId: '7', source: 'renewal' },
  customer: 'cus_synthetic',
  payment_method: 'pm_synthetic',
  livemode: false,
});
const session = () => ({
  id: 'cs_synthetic',
  url: 'https://checkout.stripe.com/synthetic',
  amount_total: 199,
  currency: 'eur',
  metadata: { paymentId: '7', source: 'checkout' },
  payment_status: 'paid',
  payment_intent: null,
  livemode: false,
});
function signedRaw(body: string, timestamp = String(Math.floor(now.getTime() / 1000))) {
  return new Request('https://portal.example.invalid/webhook', {
    method: 'POST',
    body,
    headers: { 'stripe-signature': `t=${timestamp},v1=${hmac(secret, `${timestamp}.${body}`)}` },
  });
}
function signed(object: unknown, type = 'payment_intent.succeeded', live = false) {
  return signedRaw(JSON.stringify({ id: 'evt_synthetic', type, livemode: live, data: { object } }));
}
const fetch = vi.fn<typeof globalThis.fetch>();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  fetch.mockReset();
  fetch.mockImplementation(async () => Response.json(payment()));
  vi.stubGlobal('fetch', fetch);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Stripe authenticated requests and amount boundaries', () => {
  it.each([false, true])(
    'sends exact integer EUR, stable idempotency and scoped return URLs (recurring=%s)',
    async (recurring) => {
      fetch.mockImplementation(async () => Response.json(session()));
      const result = await provider().createCheckout({ ...intent(), recurring });
      expect(result).toEqual({
        providerPaymentId: 'cs_synthetic',
        checkoutUrl: 'https://checkout.stripe.com/synthetic',
      });
      const [url, options] = fetch.mock.calls[0] ?? [];
      expect(url).toBe('https://api.stripe.com/v1/checkout/sessions');
      expect(options).toMatchObject({
        method: 'POST',
        headers: { authorization: 'Bearer sk_test_synthetic', 'idempotency-key': 'checkout-7' },
        signal: expect.any(AbortSignal),
      });
      const body = new URLSearchParams(String(options?.body));
      expect(body.get('success_url')).toBe(intent().returnUrl);
      expect(body.get('cancel_url')).toBe(intent().returnUrl);
      expect(body.get('line_items[0][price_data][unit_amount]')).toBe('199');
      expect(body.get('metadata[paymentId]')).toBe('7');
      expect(body.get('payment_intent_data[metadata][source]')).toBe('checkout');
      expect(body.get('customer_creation')).toBe(recurring ? 'always' : 'if_required');
      expect(body.get('payment_intent_data[setup_future_usage]')).toBe(
        recurring ? 'off_session' : null,
      );
    },
  );

  it.each([0, -1, 1.99, Number.MAX_SAFE_INTEGER + 1, Number.NaN])(
    'rejects unsafe minor amount %s before an external request',
    async (amount) => {
      await expect(provider().createCheckout({ ...intent(), amount })).rejects.toThrow();
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it.each(['RUB', 'UAH'] as const)(
    'rejects unsupported %s instead of silently converting money',
    async (currency) => {
      await expect(provider().createCheckout({ ...intent(), currency })).rejects.toMatchObject({
        code: 'unsupported',
      });
      await expect(provider().createSubscription({ ...intent(), currency })).rejects.toMatchObject({
        code: 'unsupported',
      });
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it('fails closed without API credentials', async () => {
    await expect(new StripeProvider('', secret).createCheckout(intent())).rejects.toMatchObject({
      code: 'configuration',
    });
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([{ url: null }, { url: undefined }])(
    'refuses a checkout response without a hosted URL: %j',
    async (patch) => {
      fetch.mockImplementation(async () => Response.json({ ...session(), ...patch }));
      await expect(provider().createCheckout(intent())).rejects.toMatchObject({
        code: 'unavailable',
      });
    },
  );
  it.each([
    { livemode: true },
    { amount_total: 0 },
    { currency: 'usd' },
    { metadata: { paymentId: 'not-an-id', source: 'checkout' } },
    { id: '../sessions/other' },
  ])('does not trust malformed or live checkout data: %j', async (patch) => {
    fetch.mockImplementation(async () => Response.json({ ...session(), ...patch }));
    await expect(provider().createCheckout(intent())).rejects.toThrow();
  });
  it.each(['network', 'json', 'status', 'invalid-decline'] as const)(
    'keeps %s provider failures retryable without exposing raw error content',
    async (kind) => {
      if (kind === 'network') fetch.mockRejectedValue(new Error('private-provider-error'));
      if (kind === 'json') fetch.mockResolvedValue(new Response('not-json', { status: 200 }));
      if (kind === 'status')
        fetch.mockResolvedValue(
          Response.json({ secret: 'private-provider-error' }, { status: 500 }),
        );
      if (kind === 'invalid-decline')
        fetch.mockResolvedValue(Response.json({ error: { payment_intent: {} } }, { status: 402 }));
      await expect(provider().createSubscription(intent())).rejects.toMatchObject({
        code: 'unavailable',
        message: 'Payment provider: unavailable',
      });
      expect(fetch).toHaveBeenCalledOnce();
    },
  );
  it.each([
    undefined,
    'card-number',
    'cus_good:card_bad',
    'customer_bad:pm_good',
    'cus_good:pm_good:extra',
  ])('rejects an invalid saved method %s before charging', async (paymentMethodId) => {
    await expect(
      provider().createSubscription({ ...intent(), paymentMethodId }),
    ).rejects.toMatchObject({ code: 'validation' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([
    ['succeeded', 'succeeded'],
    ['requires_action', 'failed'],
    ['canceled', 'failed'],
    ['processing', 'pending'],
  ])('normalizes off-session %s as %s without another charge attempt', async (status, expected) => {
    fetch.mockImplementation(async () =>
      Response.json({ ...payment(), status, customer: null, payment_method: null }),
    );
    const result = await provider().createSubscription(intent());
    expect(result.event).toMatchObject({
      status: expected,
      amount: 199,
      currency: 'EUR',
      paymentId: 7,
      eventId: `payment_intent.${status}:pi_synthetic`,
    });
    expect(result.event?.paymentMethodId).toBeUndefined();
    expect(fetch).toHaveBeenCalledOnce();
  });
});

describe('Stripe webhook byte authentication and mode isolation', () => {
  it('does not inspect a body or contact Stripe when the webhook secret is absent', async () => {
    await expect(
      new StripeProvider('sk_test_synthetic', '').parseWebhook(signed(payment())),
    ).rejects.toMatchObject({ code: 'configuration' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(['missing', 'timestamp', 'old', 'future', 'signature', 'changed-bytes'] as const)(
    'rejects a %s signature',
    async (kind) => {
      const request = signed(payment());
      if (kind === 'missing') request.headers.delete('stripe-signature');
      if (kind === 'timestamp') request.headers.set('stripe-signature', 't=NaN,v1=bad');
      if (kind === 'signature')
        request.headers.set(
          'stripe-signature',
          `t=${Math.floor(now.getTime() / 1000)},v1=${'0'.repeat(64)}`,
        );
      const candidate =
        kind === 'old'
          ? signedRaw('{}', String(Math.floor(now.getTime() / 1000) - 301))
          : kind === 'future'
            ? signedRaw('{}', String(Math.floor(now.getTime() / 1000) + 301))
            : kind === 'changed-bytes'
              ? new Request(request.url, {
                  method: 'POST',
                  body: 'changed',
                  headers: request.headers,
                })
              : request;
      await expect(provider().parseWebhook(candidate)).rejects.toMatchObject({
        code: 'verification',
      });
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it.each([
    { label: 'malformed', body: '{invalid-json' },
    { label: 'oversized', body: ' '.repeat(262145) },
  ])('rejects $label raw bodies', async ({ body }) => {
    await expect(provider().parseWebhook(signedRaw(body))).rejects.toMatchObject({
      code: 'validation',
    });
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(['envelope', 'session', 'payment'] as const)(
    'rejects live mode in the %s even with a valid signature',
    async (location) => {
      const object =
        location === 'session'
          ? { ...session(), livemode: true }
          : { ...payment(), livemode: location === 'payment' };
      await expect(
        provider().parseWebhook(
          signed(
            object,
            location === 'session' ? 'checkout.session.completed' : 'payment_intent.succeeded',
            location === 'envelope',
          ),
        ),
      ).rejects.toMatchObject({ code: 'verification' });
    },
  );
  it.each([
    ['checkout.session.completed', 'unpaid', 'pending'],
    ['checkout.session.async_payment_failed', 'unpaid', 'failed'],
    ['checkout.session.expired', 'unpaid', 'failed'],
    ['checkout.session.async_payment_succeeded', 'paid', 'succeeded'],
  ])('normalizes signed %s / %s as %s', async (type, paymentStatus, status) => {
    expect(
      await provider().parseWebhook(signed({ ...session(), payment_status: paymentStatus }, type)),
    ).toMatchObject({ providerPaymentId: 'cs_synthetic', amount: 199, status });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('requires both fetched saved-method components and the fetched intent test mode', async () => {
    fetch.mockImplementation(async () => Response.json({ ...payment(), customer: null }));
    const result = await provider().parseWebhook(
      signed({ ...session(), payment_intent: 'pi_synthetic' }, 'checkout.session.completed'),
    );
    expect(result.paymentMethodId).toBeUndefined();
    fetch.mockImplementation(async () => Response.json({ ...payment(), livemode: true }));
    await expect(
      provider().parseWebhook(
        signed({ ...session(), payment_intent: 'pi_synthetic' }, 'checkout.session.completed'),
      ),
    ).rejects.toMatchObject({ code: 'verification' });
  });
});

describe('Stripe refunds preserve payment identity', () => {
  const refund = () => ({
    paymentId: 7,
    providerPaymentId: 'pi_synthetic',
    idempotencyKey: 'refund-7',
    amount: 199,
    currency: 'EUR' as const,
  });
  it.each(['succeeded', 'pending'])(
    'uses exact amount and idempotency for %s refunds',
    async (status) => {
      fetch.mockImplementation(async () => Response.json({ id: 're_synthetic', status }));
      const result = await provider().refund(refund());
      expect(result).toMatchObject({
        providerRefundId: 're_synthetic',
        status: status === 'succeeded' ? 'succeeded' : 'pending',
      });
      expect(result.event?.status).toBe(status === 'succeeded' ? 'refunded' : undefined);
      const [url, options] = fetch.mock.calls[0] ?? [];
      expect(url).toBe('https://api.stripe.com/v1/refunds');
      expect(new Headers(options?.headers).get('idempotency-key')).toBe('refund-7');
      const body = new URLSearchParams(String(options?.body));
      expect(body.get('payment_intent')).toBe('pi_synthetic');
      expect(body.get('amount')).toBe('199');
    },
  );
  it('resolves a hosted session to its payment intent without replacing the original event identity', async () => {
    fetch
      .mockResolvedValueOnce(Response.json({ ...session(), payment_intent: 'pi_synthetic' }))
      .mockResolvedValueOnce(Response.json({ id: 're_synthetic', status: 'succeeded' }));
    const result = await provider().refund({ ...refund(), providerPaymentId: 'cs_synthetic' });
    expect(result.event?.providerPaymentId).toBe('cs_synthetic');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it.each([null, 'cus_not_a_payment'])(
    'refuses a session without a payment intent: %s',
    async (paymentIntent) => {
      fetch.mockImplementation(async () =>
        Response.json({ ...session(), payment_intent: paymentIntent }),
      );
      await expect(
        provider().refund({ ...refund(), providerPaymentId: 'cs_synthetic' }),
      ).rejects.toMatchObject({ code: 'validation' });
      expect(fetch).toHaveBeenCalledOnce();
    },
  );
  it('refuses a provider identifier containing path traversal', async () => {
    await expect(
      provider().refund({ ...refund(), providerPaymentId: '../other' }),
    ).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not revoke access for a signed partial charge refund', async () => {
    await expect(
      provider().parseWebhook(
        signed({ payment_intent: 'pi_synthetic', refunded: false }, 'charge.refunded'),
      ),
    ).rejects.toMatchObject({ code: 'unsupported' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('normalizes a renewal refund without a Checkout session lookup', async () => {
    expect(
      await provider().parseWebhook(
        signed({ payment_intent: 'pi_synthetic', refunded: true }, 'charge.refunded'),
      ),
    ).toMatchObject({ status: 'refunded', providerPaymentId: 'pi_synthetic', paymentId: 7 });
    expect(fetch).toHaveBeenCalledOnce();
  });
  it.each(['missing', 'foreign', 'live', 'valid'] as const)(
    'requires the correct checkout session for a checkout refund: %s',
    async (state) => {
      fetch
        .mockResolvedValueOnce(
          Response.json({ ...payment(), metadata: { paymentId: '7', source: 'checkout' } }),
        )
        .mockResolvedValueOnce(
          Response.json({
            data:
              state === 'missing'
                ? []
                : [
                    {
                      ...session(),
                      metadata: { paymentId: state === 'foreign' ? '8' : '7', source: 'checkout' },
                      livemode: state === 'live',
                    },
                  ],
          }),
        );
      const operation = provider().parseWebhook(
        signed({ payment_intent: 'pi_synthetic', refunded: true }, 'charge.refunded'),
      );
      if (state === 'valid')
        await expect(operation).resolves.toMatchObject({
          providerPaymentId: 'cs_synthetic',
          status: 'refunded',
        });
      else await expect(operation).rejects.toMatchObject({ code: 'verification' });
      expect(fetch.mock.calls[1]?.[0]).toBe(
        'https://api.stripe.com/v1/checkout/sessions?payment_intent=pi_synthetic&limit=1',
      );
    },
  );
});
