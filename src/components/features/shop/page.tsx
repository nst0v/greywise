import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { z } from 'zod';

import { Annotation } from '@/components/brand';
import { RichText } from '@/components/features/content/RichText';
import { LocalDate } from '@/components/ui/local-date';
import { PillButton } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';
import { currencies, isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { contentCopy } from '@/modules/public-content/copy';
import { localizedMetadata } from '@/modules/seo/metadata';
import {
  getShopCart,
  getShopCatalog,
  getShopOrder,
  getShopOrders,
  getShopProduct,
} from '@/modules/shop/queries';

import { Cart } from './cart';
import { Catalog, ProductTile } from './catalog';
import { ShopCheckout } from './checkout';
import { Order } from './order';
import { Product } from './product';
import styles from './shop.module.css';

import type { ReactNode } from 'react';

export type ShopPageProps = {
  params: Promise<{ locale: string; slug?: string; category?: string; id?: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};
export type ShopPageMode = 'catalog' | 'product' | 'cart' | 'checkout' | 'order' | 'orders';

export async function shopMetadata({ params }: ShopPageProps, mode: ShopPageMode = 'catalog') {
  const route = await params;
  if (!isLocale(route.locale) || !isEnabled('shop')) notFound();
  const shop = await loadNamespace(route.locale, 'shop');
  const data = route.slug
    ? await getShopProduct(route.locale, new Headers(await headers()), route.slug)
    : null;
  const metadata = await localizedMetadata({
    locale: route.locale,
    pathname: route.slug ? `/shop/p/${encodeURIComponent(route.slug)}` : '/shop',
    title: data?.product.title ?? shop.title,
  });
  return ['cart', 'checkout', 'orders', 'order'].includes(mode)
    ? { ...metadata, robots: { index: false, follow: false } }
    : metadata;
}

export async function ShopPage({
  params,
  searchParams,
  mode,
}: ShopPageProps & { mode: ShopPageMode }) {
  const route = await params;
  const { locale } = route;
  const checkoutEnabled = isEnabled('shopCheckout');
  if (
    !isLocale(locale) ||
    !isEnabled('shop') ||
    (!checkoutEnabled && ['cart', 'checkout', 'order', 'orders'].includes(mode))
  )
    notFound();
  setRequestLocale(locale);
  const shop = await loadNamespace(locale, 'shop');
  const t = createTranslator({ locale, messages: { shop }, namespace: 'shop' });
  const query: Record<string, string | string[] | undefined> = {
    ...((await searchParams) ?? {}),
    ...(route.category ? { category: route.category } : {}),
  };
  const currency = z.enum(currencies).optional().catch(undefined).parse(query.currency);
  const requestHeaders = new Headers(await headers());
  let title =
    mode === 'cart'
      ? t('cart')
      : mode === 'checkout'
        ? t('checkout')
        : mode === 'orders'
          ? t('orders')
          : t('title');
  let content: ReactNode;
  if (mode === 'catalog') {
    const data = await getShopCatalog(locale, requestHeaders, query);
    if (
      route.category &&
      !data.categories.some(
        (category) => String(category.id) === route.category || category.slug === route.category,
      )
    )
      notFound();
    content = (
      <Catalog data={data} locale={locale} query={query} checkoutEnabled={checkoutEnabled} t={t} />
    );
  } else if (mode === 'product') {
    if (!route.slug) notFound();
    const data = await getShopProduct(locale, requestHeaders, route.slug, currency);
    if (!data) notFound();
    content = (
      <>
        <Product data={data} locale={locale} checkoutEnabled={checkoutEnabled}>
          <RichText value={data.product.description} locale={locale} copy={contentCopy(locale)} />
        </Product>
        {data.related.length ? (
          <section className={styles.related}>
            <h2>{t('related')}</h2>
            <div className={styles.relatedGrid}>
              {data.related.map((product) => (
                <ProductTile
                  key={product.id}
                  product={product}
                  locale={locale}
                  currency={data.currency}
                  vip={data.vip}
                  checkoutEnabled={checkoutEnabled}
                  t={t}
                />
              ))}
            </div>
          </section>
        ) : null}
      </>
    );
  } else if (mode === 'orders') {
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .catch(1)
      .parse(query.page ?? 1);
    const result = await getShopOrders(locale, requestHeaders, page);
    content = (
      <>
        <ul className={styles.orderList}>
          {result.orders.map((order) => (
            <li key={order.id}>
              <div>
                <h2>{t('orderTitle', { number: order.number })}</h2>
                <p>{t(`status.${order.status}`)}</p>
                <LocalDate value={order.createdAt} locale={locale} />
              </div>
              <PillButton href={`/${locale}/shop/orders/${order.id}`} variant="outline">
                {t('openOrder')}
              </PillButton>
            </li>
          ))}
        </ul>
        {!result.orders.length ? <p>{t('noOrders')}</p> : null}
        <nav className={styles.actions} aria-label={t('orders')}>
          {page > 1 ? (
            <PillButton href={`/${locale}/shop/orders?page=${page - 1}`} variant="outline">
              {t('previous')}
            </PillButton>
          ) : null}
          {result.hasNextPage ? (
            <PillButton href={`/${locale}/shop/orders?page=${page + 1}`} variant="outline">
              {t('next')}
            </PillButton>
          ) : null}
        </nav>
      </>
    );
  } else if (mode === 'order') {
    const id = z.coerce.number().int().positive().safeParse(route.id);
    if (!id.success) notFound();
    const order = await getShopOrder(locale, requestHeaders, id.data);
    if (!order) notFound();
    title = t('orderTitle', { number: order.number });
    content = <Order order={order} locale={locale} t={t} />;
  } else {
    const { cart, user } = await getShopCart(locale, requestHeaders, currency);
    content =
      mode === 'cart' ? (
        <Cart initialCart={cart} locale={locale} />
      ) : !cart.items.length ? (
        <div className={styles.empty}>
          <h2>{t('emptyCart')}</h2>
          <PillButton href={`/${locale}/shop`}>{t('catalog')}</PillButton>
        </div>
      ) : !user ? (
        <div className={styles.panel}>
          <h2>{t('signIn')}</h2>
          <p>{t('signInBody')}</p>
          <PillButton href={`/${locale}/auth/login`}>{t('signIn')}</PillButton>
        </div>
      ) : (
        <ShopCheckout cart={cart} locale={locale} />
      );
  }
  return (
    <NextIntlClientProvider messages={{ shop }}>
      <main id="main-content" className={styles.page}>
        <nav className={styles.topnav} aria-label={t('catalog')}>
          <PillButton href={`/${locale}/shop`} variant="outline">
            {mode === 'catalog' ? t('catalog') : t('back')}
          </PillButton>
          {checkoutEnabled && mode !== 'orders' ? (
            <PillButton href={`/${locale}/shop/orders`} variant="outline">
              {t('orders')}
            </PillButton>
          ) : null}
          {checkoutEnabled && mode !== 'cart' ? (
            <PillButton href={`/${locale}/shop/cart`} variant="outline">
              {t('cart')}
            </PillButton>
          ) : null}
        </nav>
        {mode === 'product' ? null : (
          <header className={styles.hero}>
            <p className={styles.overline}>{t('eyebrow')}</p>
            <h1>{title}</h1>
            {mode === 'catalog' ? (
              <>
                <p className={styles.intro}>{t('intro')}</p>
                <Annotation>{t('annotation')}</Annotation>
              </>
            ) : null}
          </header>
        )}
        {!checkoutEnabled ? <p className={styles.showcase}>{t('showcase')}</p> : null}
        {content}
      </main>
    </NextIntlClientProvider>
  );
}
