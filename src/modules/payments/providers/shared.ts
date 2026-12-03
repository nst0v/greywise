import { createHmac, timingSafeEqual } from 'node:crypto';

import { PaymentProviderError } from '../types';

export function hmac(secret: string, value: string): string {
  return createHmac('sha256', secret).update(value).digest('hex');
}
export function equalSignature(actual: string, expected: string): boolean {
  return (
    /^[a-f\d]{64}$/iu.test(actual) &&
    timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'))
  );
}
export async function webhookBody(request: Request): Promise<string> {
  const { readBoundedBody } = await import('@/modules/security/request-body');
  try {
    return Buffer.from(await readBoundedBody(request, 262_144)).toString('utf8');
  } catch {
    throw new PaymentProviderError('validation');
  }
}
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new PaymentProviderError('validation');
  }
}
export function decimalAmount(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new PaymentProviderError('validation');
  return `${Math.trunc(amount / 100)}.${String(amount % 100).padStart(2, '0')}`;
}
export function parseDecimalAmount(amount: string): number {
  if (!/^\d+\.\d{2}$/u.test(amount)) throw new PaymentProviderError('verification');
  const [whole = '', fractional = ''] = amount.split('.');
  const minor = BigInt(whole) * 100n + BigInt(fractional);
  if (minor > BigInt(Number.MAX_SAFE_INTEGER) || minor <= 0n)
    throw new PaymentProviderError('verification');
  return Number(minor);
}
export async function providerRequest(url: string, init: RequestInit): Promise<unknown> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(8_000) });
    if (!response.ok) throw new PaymentProviderError('unavailable');
    return (await response.json()) as unknown;
  } catch (error) {
    if (error instanceof PaymentProviderError) throw error;
    throw new PaymentProviderError('unavailable');
  }
}
