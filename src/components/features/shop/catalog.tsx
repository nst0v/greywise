import Form from 'next/form';

import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';
import { currencies } from '@/i18n/config';

import { formatMoney } from '../payments/format';

import { QuickAdd } from './actions';
import { DropCountdown } from './countdown';
import { Interest } from './interest';
import styles from './shop.module.css';

import type { Currency, Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { ShopCatalog, ShopProduct } from '@/modules/shop/view-types';

type Query = Record<string, string | string[] | undefined>;
const queryValue = (query: Query, key: string) =>
  typeof query[key] === 'string' ? query[key] : '';

export function ProductTile({
  product,
  locale,
  currency,
  vip,
  checkoutEnabled,
  t,
  priority = false,
}: {
  product: ShopProduct;
  locale: Locale;
  currency: Currency;
  vip: boolean;
  checkoutEnabled: boolean;
  t: NamespacedTranslator<'shop'>;
  priority?: boolean;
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
      <NextLink href={href} className={styles.imageLink}>
        <ArtistImage
          {...product.images[0]}
          alt={product.images[0]?.alt || product.title}
          placeholderLabel={t('noImage')}
          aspect="4:5"
          priority={priority}
          sizes="(min-width: 1200px) 24rem, (min-width: 960px) 33vw, (min-width: 600px) 46vw, min(90vw, 20rem)"
        />
        {product.isDrop ? <span className={styles.tag}>{t('drop')}</span> : null}
      </NextLink>
      <div className={styles.tileHeading}>
        <h2>
          <NextLink href={href} className="hover-underline">
            {product.title}
          </NextLink>
        </h2>
        <p>
          {price
            ? formatMoney(
                vip && price.vipAmount != null ? price.vipAmount : price.amount,
                currency,
                locale,
              )
            : t('unavailablePrice')}
        </p>
      </div>
      {price?.vipAmount != null && !vip ? (
        <p className={styles.muted}>
          {t('vipPrice', { price: formatMoney(price.vipAmount, currency, locale) })}
        </p>
      ) : null}
      {waiting && opensAt ? (
        <DropCountdown at={opensAt} label={vip ? t('vipOpens') : t('dropOpens')} />
      ) : null}
      {!checkoutEnabled ? (
        <Interest productId={product.id} locale={locale} label={t('comingSoon')} />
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

export function Catalog({
  data,
  locale,
  query,
  checkoutEnabled,
  t,
}: {
  data: ShopCatalog;
  locale: Locale;
  query: Query;
  checkoutEnabled: boolean;
  t: NamespacedTranslator<'shop'>;
}) {
  const selectedCategory =
    data.categories.find((row) => row.slug === queryValue(query, 'category'))?.id ??
    queryValue(query, 'category');
  function pageHref(page: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (typeof value === 'string') params.set(key, value);
    params.set('page', String(page));
    return `/${locale}/shop?${params}`;
  }
  return (
    <>
      <Form
        key={pageHref(1)}
        prefetch={false}
        className={styles.filters}
        action={`/${locale}/shop`}
      >
        <label>
          {t('category')}
          <select name="category" defaultValue={selectedCategory}>
            <option value="">{t('allCategories')}</option>
            {data.categories.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('size')}
          <select name="size" defaultValue={queryValue(query, 'size')}>
            <option value="">{t('allSizes')}</option>
            {data.sizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('minPrice')}
          <input
            type="number"
            inputMode="decimal"
            name="min"
            min="0"
            step="0.01"
            defaultValue={queryValue(query, 'min')}
          />
        </label>
        <label>
          {t('maxPrice')}
          <input
            type="number"
            inputMode="decimal"
            name="max"
            min="0"
            step="0.01"
            defaultValue={queryValue(query, 'max')}
          />
        </label>
        <label>
          {t('currency')}
          <select name="currency" defaultValue={data.currency}>
            {currencies.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('sort')}
          <select name="sort" defaultValue={queryValue(query, 'sort') || 'newest'}>
            <option value="newest">{t('sortNewest')}</option>
            <option value="priceAsc">{t('sortPriceAsc')}</option>
            <option value="priceDesc">{t('sortPriceDesc')}</option>
          </select>
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            name="inStock"
            value="1"
            defaultChecked={Boolean(queryValue(query, 'inStock'))}
          />
          <span>{t('inStock')}</span>
        </label>
        <div className={styles.actions}>
          <PillButton type="submit">{t('filter')}</PillButton>
          <NextLink href={`/${locale}/shop`}>{t('reset')}</NextLink>
        </div>
      </Form>
      {!data.products.length ? (
        <div className={styles.empty}>
          <h2>{t('noProducts')}</h2>
          <p>{t('noProductsBody')}</p>
        </div>
      ) : null}
      <div className={styles.grid} data-testid="shop-catalog">
        {data.products.map((product, index) => (
          <ProductTile
            key={product.id}
            product={product}
            locale={locale}
            currency={data.currency}
            vip={data.vip}
            checkoutEnabled={checkoutEnabled}
            t={t}
            priority={index === 0}
          />
        ))}
      </div>
      <nav className={styles.actions} aria-label={t('pagination')}>
        {data.page > 1 ? (
          <PillButton href={pageHref(data.page - 1)} variant="outline">
            {t('previous')}
          </PillButton>
        ) : null}
        {data.hasNextPage ? (
          <PillButton href={pageHref(data.page + 1)} variant="outline">
            {t('next')}
          </PillButton>
        ) : null}
      </nav>
    </>
  );
}
