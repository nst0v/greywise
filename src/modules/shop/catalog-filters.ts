import type { ShopFilters } from './view-types';
import type { Locale } from '@/i18n/config';

export function shopCatalogHref(locale: Locale, filters: ShopFilters, page = 1): string {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.size) params.set('size', filters.size);
  if (filters.min !== undefined) params.set('min', String(filters.min));
  if (filters.max !== undefined) params.set('max', String(filters.max));
  if (filters.inStock) params.set('inStock', '1');
  if (filters.sort !== 'newest') params.set('sort', filters.sort);
  params.set('currency', filters.currency);
  if (page > 1) params.set('page', String(page));
  return `/${locale}/shop?${params}`;
}
