import type { Product } from '@/payload-types';

export function dropOpensAt(
  product: Pick<Product, 'isDrop' | 'dropAt' | 'vipEarlyAccessMinutes'>,
  vip: boolean,
): number {
  if (!product.isDrop || !product.dropAt) return 0;
  return Date.parse(product.dropAt) - (vip ? (product.vipEarlyAccessMinutes ?? 0) * 60_000 : 0);
}

export function productIsAvailable(product: Product, level: number, now = Date.now()): boolean {
  return Boolean(
    product.isActive &&
    product._status === 'published' &&
    (!product.publishedAt || Date.parse(product.publishedAt) <= now) &&
    (product.minLevel ?? 0) <= level,
  );
}
