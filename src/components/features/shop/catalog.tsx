import { X } from 'lucide-react';

import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';
import { shopCatalogHref } from '@/modules/shop/catalog-filters';

import { formatMoney } from '../payments/format';

import { QuickAdd } from './actions';
import { CatalogControls } from './catalog-controls';
import { DropCountdown } from './countdown';
import { Interest } from './interest';
import styles from './shop.module.css';

import type { Currency, Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { ShopCatalog, ShopFilters, ShopProduct } from '@/modules/shop/view-types';

export function ProductTile({
  product,
  locale,
  currency,
  vip,
  checkoutEnabled,
  t,
  priority = false,
  compact = false,
}: {
  product: ShopProduct;
  locale: Locale;
  currency: Currency;
  vip: boolean;
  checkoutEnabled: boolean;
  t: NamespacedTranslator<'shop'>;
  priority?: boolean;
  compact?: boolean;
}) {
  const href = `/${locale}/shop/p/${encodeURIComponent(product.slug)}?currency=${currency}`;
  const price = product.prices.find((row) => row.currency === currency);
  const variant = product.variants.find((row) => row.available > 0);
  const opensAt =
    product.isDrop && product.dropAt
      ? new Date(
          Date.parse(product.dropAt) - (vip ? product.vipEarlyAccessMinutes * 60000 : 0),
        ).toISOString()
      : null;
  const waiting = opensAt !== null && Date.parse(opensAt) > Date.now();
  return (
    <article className={styles.tile}>
      <NextLink href={href} className={styles.tileLink}>
        <div className={styles.photo}>
          <ArtistImage
            {...product.images[0]}
            alt={product.images[0]?.alt || product.title}
            placeholderLabel={t('noImage')}
            aspect="4:5"
            priority={priority}
            sizes={
              compact
                ? '(min-width: 1200px) 18rem, (min-width: 1040px) 24vw, (min-width: 680px) 31vw, 47vw'
                : '(min-width: 1200px) 24rem, (min-width: 960px) 33vw, (min-width: 600px) 46vw, min(90vw, 20rem)'
            }
          />
          {product.isDrop ? <span className={styles.tag}>{t('drop')}</span> : null}
        </div>
        <h2>{product.title}</h2>
        <p>
          {price
            ? formatMoney(
                vip && price.vipAmount != null ? price.vipAmount : price.amount,
                currency,
                locale,
              )
            : t('unavailablePrice')}
        </p>
      </NextLink>
      {price?.vipAmount != null && !vip ? (
        <p className={styles.muted}>
          {t('vipPrice', { price: formatMoney(price.vipAmount, currency, locale) })}
        </p>
      ) : null}
      {waiting && opensAt ? (
        <DropCountdown at={opensAt} label={vip ? t('vipOpens') : t('dropOpens')} />
      ) : null}
      {!checkoutEnabled ? (
        <Interest
          productId={product.id}
          locale={locale}
          label={t('comingSoon')}
          tileTitle={compact ? product.title : undefined}
        />
      ) : waiting || !variant ? (
        <Interest
          productId={product.id}
          locale={locale}
          label={!variant ? t('waitlist') : t('notify')}
        />
      ) : product.variants.length === 1 && price ? (
        <QuickAdd productId={product.id} sku={variant.sku} currency={currency} locale={locale} />
      ) : (
        <PillButton href={href} variant="outline">
          {t('chooseVariant')}
        </PillButton>
      )}
    </article>
  );
}

function activeFilters(data: ShopCatalog, locale: Locale, t: NamespacedTranslator<'shop'>) {
  const { filters } = data;
  const { category, size, min, max, inStock, currency } = filters;
  const selected: { label: string; href: string }[] = [];
  function add(label: string, change: Partial<ShopFilters>) {
    selected.push({ label, href: shopCatalogHref(locale, { ...filters, ...change }) });
  }
  if (category)
    add(data.categories.find((row) => String(row.id) === category)?.title ?? category, {
      category: undefined,
    });
  if (size) add(size === 'ONE SIZE' ? t('oneSize') : `${t('size')} ${size}`, { size: undefined });
  if (min !== undefined)
    add(`${t('minPrice')} ${formatMoney(Math.round(min * 100), currency, locale)}`, {
      min: undefined,
    });
  if (max !== undefined)
    add(`${t('maxPrice')} ${formatMoney(Math.round(max * 100), currency, locale)}`, {
      max: undefined,
    });
  if (inStock) add(t('inStock'), { inStock: false });
  return selected;
}

export function Catalog({
  data,
  locale,
  checkoutEnabled,
  t,
}: {
  data: ShopCatalog;
  locale: Locale;
  checkoutEnabled: boolean;
  t: NamespacedTranslator<'shop'>;
}) {
  const { filters, page, total, products, hasNextPage } = data;
  const selected = activeFilters(data, locale, t);
  const reset = shopCatalogHref(locale, {
    currency: filters.currency,
    sort: filters.sort,
    inStock: false,
  });
  const pageHref = (number: number) => shopCatalogHref(locale, filters, number);
  return (
    <>
      <header className={styles.catalogHeader}>
        <div className={styles.catalogTitle}>
          <h1>{t('catalogTitle')}</h1>
          <div className={styles.catalogInfo}>
            <span role="status">{t('productCount', { count: total })}</span>
            {!checkoutEnabled ? <span className={styles.preview}>{t('preview')}</span> : null}
          </div>
        </div>
        <CatalogControls
          locale={locale}
          categories={data.categories}
          sizes={data.sizes}
          filters={filters}
          count={selected.length}
        />
      </header>
      {selected.length ? (
        <nav className={styles.applied} aria-label={t('filters')}>
          {selected.map(({ label, href }) => (
            <NextLink
              key={href}
              href={href}
              scroll={false}
              aria-label={t('removeFilter', { filter: label })}
            >
              <span>{label}</span>
              <X size={15} strokeWidth={1.75} aria-hidden="true" />
            </NextLink>
          ))}
          <NextLink href={reset} scroll={false} className={styles.reset}>
            {t('reset')}
          </NextLink>
        </nav>
      ) : null}
      {!products.length ? (
        <div className={styles.empty}>
          {page > 1 && total ? (
            <>
              <h2>{t('emptyPage')}</h2>
              <PillButton href={pageHref(1)}>{t('firstPage')}</PillButton>
            </>
          ) : selected.length ? (
            <>
              <h2>{t('noProducts')}</h2>
              <p>{t('noProductsBody')}</p>
              <PillButton href={reset} variant="outline">
                {t('catalog')}
              </PillButton>
            </>
          ) : (
            <h2>{t('emptyCatalog')}</h2>
          )}
        </div>
      ) : null}
      <div className={styles.grid} data-testid="shop-catalog">
        {products.map((product, index) => (
          <ProductTile
            key={product.id}
            product={product}
            locale={locale}
            currency={data.currency}
            vip={data.vip}
            checkoutEnabled={checkoutEnabled}
            t={t}
            compact
            priority={index < 2}
          />
        ))}
      </div>
      {products.length && (page > 1 || hasNextPage) ? (
        <nav className={styles.actions} aria-label={t('pagination')}>
          {page > 1 ? (
            <PillButton href={pageHref(page - 1)} variant="outline">
              {t('previous')}
            </PillButton>
          ) : null}
          {hasNextPage ? (
            <PillButton href={pageHref(page + 1)} variant="outline">
              {t('next')}
            </PillButton>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
