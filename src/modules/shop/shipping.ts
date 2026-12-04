import type { addressSchema } from './schema';
import type { Currency } from '@/i18n/config';
import type { z } from 'zod';

export interface DeliveryProvider {
  readonly id: 'pickup' | 'cdek' | 'russianPost' | 'novaPoshta';
  quote(
    currency: Currency,
    address?: z.infer<typeof addressSchema>,
  ): { available: boolean; amount: number };
}
export const deliveryProviders: readonly DeliveryProvider[] = [
  { id: 'pickup', quote: () => ({ available: true, amount: 0 }) },
  { id: 'cdek', quote: () => ({ available: false, amount: 0 }) },
  { id: 'russianPost', quote: () => ({ available: false, amount: 0 }) },
  { id: 'novaPoshta', quote: () => ({ available: false, amount: 0 }) },
];
