import type { Currency } from '@/i18n/config';

export type ShopImage = { src: string; alt: string; blurhash?: string };
export type ShopProduct = {
  id: number;
  slug: string;
  title: string;
  description: unknown;
  categoryId: number;
  images: ShopImage[];
  prices: { currency: Currency; amount: number; vipAmount?: number | null }[];
  variants: {
    sku: string;
    size?: string | null;
    color?: string | null;
    label: string;
    available: number;
    maxPerOrder: number;
  }[];
  isDrop: boolean;
  dropAt?: string | null;
  vipEarlyAccessMinutes: number;
  maxPerPerson: number;
  sizeGuide?: string | null;
  shippingInfo?: string | null;
};

export type ShopFilters = {
  category?: string;
  size?: string;
  min?: number;
  max?: number;
  inStock: boolean;
  sort: 'newest' | 'priceAsc' | 'priceDesc';
  currency: Currency;
};

export type ShopCatalog = {
  products: ShopProduct[];
  categories: { id: number; title: string; slug?: string | null }[];
  sizes: string[];
  filters: ShopFilters;
  total: number;
  page: number;
  hasNextPage: boolean;
  currency: Currency;
  vip: boolean;
};

export type ShopCart = {
  id?: number;
  currency: Currency;
  items: {
    productId: number;
    sku: string;
    title: string;
    slug: string;
    qty: number;
    unitPrice: number;
    previousUnitPrice?: number | null;
    priceChanged: boolean;
    available: number;
    maxPerOrder: number;
  }[];
  subtotal: number;
};

export type ShopOrderStatus =
  | 'pending'
  | 'paid'
  | 'packed'
  | 'packing'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'canceled'
  | 'refunded';

export type ShopOrder = {
  id: number;
  number: string;
  status: ShopOrderStatus;
  currency: Currency;
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  items: { sku: string; titleSnapshot: string; price: number; qty: number }[];
  timeline: { status: ShopOrderStatus; at: string }[];
  trackingNumber?: string | null;
  createdAt: string;
};
