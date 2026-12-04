'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { LocalDate } from '@/components/ui/local-date';
import { ArtistImage } from '@/components/ui/media';
import { Dialog, Select } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';
import { currencies } from '@/i18n/config';

import { formatMoney } from '../payments/format';

import { postShopAction } from './api';
import { DropCountdown } from './countdown';
import { Interest } from './interest';
import { shopError } from './labels';
import styles from './shop.module.css';

import type { Currency, Locale } from '@/i18n/config';
import type { ShopProduct } from '@/modules/shop/view-types';
import type { ReactNode } from 'react';

type ProductData = {
  product: ShopProduct;
  related: ShopProduct[];
  currency: Currency;
  vip: boolean;
};

export function Product({
  data,
  locale,
  checkoutEnabled,
  children,
}: {
  data: ProductData;
  locale: Locale;
  checkoutEnabled: boolean;
  children: ReactNode;
}) {
  const t = useTranslations('shop');
  const live = useQuery({
    queryKey: ['shop-product', data.product.id, locale, data.currency],
    initialData: data,
    queryFn: async () => {
      const params = new URLSearchParams({
        locale,
        slug: data.product.slug,
        currency: data.currency,
      });
      const response = await fetch(`/api/shop/product?${params}`, {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error('unavailable');
      return (await response.json()) as ProductData;
    },
    refetchInterval: 20000,
    staleTime: 15000,
  });
  const { product, currency, vip } = live.data;
  const [clock, setClock] = useState(Date.now);
  const [sku, setSku] = useState(product.variants[0]?.sku ?? '');
  const [quantity, setQuantity] = useState(1);
  const gallery = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState(0);
  const selected = product.variants.find((variant) => variant.sku === sku);
  const sizes = [
    ...new Set(product.variants.flatMap((variant) => (variant.size ? [variant.size] : []))),
  ];
  const colors = [
    ...new Set(product.variants.flatMap((variant) => (variant.color ? [variant.color] : []))),
  ];
  const price = product.prices.find((row) => row.currency === currency);
  const amount = price ? (vip && price.vipAmount != null ? price.vipAmount : price.amount) : null;
  const opensAt =
    product.isDrop && product.dropAt
      ? new Date(
          Date.parse(product.dropAt) - (vip ? product.vipEarlyAccessMinutes * 60000 : 0),
        ).toISOString()
      : null;
  useEffect(() => {
    if (!opensAt) return;
    const deadlines = [opensAt, product.dropAt].flatMap((at) => (at ? [Date.parse(at)] : []));
    const timers = deadlines
      .filter((at) => at > clock)
      .map((at) => setTimeout(() => setClock(Date.now()), Math.min(2147483647, at - clock + 1)));
    return () => timers.forEach(clearTimeout);
  }, [opensAt, product.dropAt, clock]);
  const waiting = opensAt !== null && Date.parse(opensAt) > clock;
  const early =
    vip && product.isDrop && product.dropAt && Date.parse(product.dropAt) > clock && !waiting;
  const maximum = Math.min(
    selected?.available ?? 0,
    selected?.maxPerOrder ?? 0,
    product.maxPerPerson,
  );
  const mutation = useMutation({
    mutationFn: () =>
      postShopAction('cart', {
        productId: product.id,
        sku,
        qty: quantity,
        currency,
        locale,
        operation: 'add',
      }),
    onSuccess: () => live.refetch(),
  });
  const changeVariant = (nextSku: string) => {
    setSku(nextSku);
    setQuantity(1);
    mutation.reset();
  };
  const movePhoto = (index: number) => {
    const node = gallery.current;
    if (node)
      node.scrollTo({
        left: node.clientWidth * index,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
  };
  const action = !checkoutEnabled ? (
    <Interest sku={selected?.sku} productId={product.id} locale={locale} label={t('comingSoon')} />
  ) : waiting ? (
    <Interest sku={selected?.sku} productId={product.id} locale={locale} />
  ) : !selected || maximum < 1 ? (
    <Interest sku={selected?.sku} productId={product.id} locale={locale} label={t('waitlist')} />
  ) : (
    <PillButton disabled={mutation.isPending || amount === null} onClick={() => mutation.mutate()}>
      {mutation.isPending ? t('loading') : mutation.isSuccess ? t('added') : t('add')}
    </PillButton>
  );
  return (
    <div className={styles.product}>
      <div>
        <div
          className={styles.gallery}
          ref={gallery}
          role="region"
          aria-label={t('gallery')}
          onScroll={(event) =>
            setPhoto(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))
          }
        >
          {product.images.length ? (
            product.images.map((image, index) => (
              <div className={styles.slide} key={`${image.src}:${index}`}>
                <ArtistImage
                  {...image}
                  alt={image.alt || product.title}
                  placeholderLabel={t('noImage')}
                  aspect="4:5"
                  priority={index === 0}
                  sizes="(min-width: 768px) 55vw, 100vw"
                />
              </div>
            ))
          ) : (
            <div className={styles.slide}>
              <ArtistImage alt={product.title} placeholderLabel={t('noImage')} aspect="4:5" />
            </div>
          )}
        </div>
        {product.images.length > 1 ? (
          <div className={styles.galleryControls}>
            <button
              type="button"
              className="icon-button"
              aria-label={t('previousImage')}
              disabled={photo === 0}
              onClick={() => movePhoto(photo - 1)}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <span aria-live="polite">
              {t('imageNumber', { number: photo + 1, total: product.images.length })}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label={t('nextImage')}
              disabled={photo >= product.images.length - 1}
              onClick={() => movePhoto(photo + 1)}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
      <div className={styles.productDetails}>
        {product.isDrop ? <p className={styles.overline}>{t('drop')}</p> : null}
        <h1>{product.title}</h1>
        <div className={styles.price}>
          <span>
            {amount !== null ? formatMoney(amount, currency, locale) : t('unavailablePrice')}
          </span>
          {vip && price?.vipAmount != null && price.vipAmount !== price.amount ? (
            <s aria-label={t('regularPrice')}>{formatMoney(price.amount, currency, locale)}</s>
          ) : null}
        </div>
        {!vip && price?.vipAmount != null ? (
          <p>{t('vipPrice', { price: formatMoney(price.vipAmount, currency, locale) })}</p>
        ) : null}
        <form
          action={`/${locale}/shop/p/${encodeURIComponent(product.slug)}`}
          className={styles.currencyForm}
        >
          <label>
            {t('currency')}
            <select
              name="currency"
              defaultValue={currency}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
            >
              {currencies.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
        </form>
        {early ? <p className={styles.notice}>{t('vipEarly')}</p> : null}
        {waiting && opensAt ? (
          <DropCountdown at={opensAt} label={vip ? t('vipOpens') : t('dropOpens')} />
        ) : null}
        {product.isDrop && product.dropAt ? (
          <p>
            {t('dropDate')} <LocalDate value={product.dropAt} locale={locale} />
          </p>
        ) : null}
        <div className={styles.variantFields}>
          {sizes.length ? (
            <Select
              label={t('size')}
              value={selected?.size ?? ''}
              items={sizes.map((size) => ({ value: size, label: size }))}
              onValueChange={(size) => {
                const variant =
                  product.variants.find(
                    (row) => row.size === size && row.color === selected?.color,
                  ) ?? product.variants.find((row) => row.size === size);
                if (variant) changeVariant(variant.sku);
              }}
            />
          ) : null}
          {colors.length ? (
            <Select
              label={t('color')}
              value={selected?.color ?? ''}
              items={colors.map((color) => ({ value: color, label: color }))}
              onValueChange={(color) => {
                const variant =
                  product.variants.find(
                    (row) => row.color === color && row.size === selected?.size,
                  ) ?? product.variants.find((row) => row.color === color);
                if (variant) changeVariant(variant.sku);
              }}
            />
          ) : null}
          {!sizes.length && !colors.length ? (
            <Select
              label={t('chooseVariant')}
              value={sku}
              items={product.variants.map((variant) => ({
                value: variant.sku,
                label: variant.label,
              }))}
              onValueChange={changeVariant}
            />
          ) : null}
        </div>
        <p aria-live="polite">
          {selected && selected.available > 0
            ? t('stock', { count: selected.available })
            : t('soldOut')}
        </p>
        {live.isError ? <p role="status">{t('stockStale')}</p> : null}
        <p>{t('limit', { count: product.maxPerPerson })}</p>
        {product.sizeGuide ? (
          <Dialog
            trigger={<PillButton variant="outline">{t('sizeGuide')}</PillButton>}
            title={t('sizeGuide')}
            closeLabel={t('close')}
          >
            <p className={styles.preserve}>{product.sizeGuide}</p>
          </Dialog>
        ) : null}
        {checkoutEnabled && !waiting && maximum > 0 ? (
          <label className={styles.quantity}>
            {t('quantity')}
            <input
              type="number"
              min="1"
              max={maximum}
              value={quantity}
              inputMode="numeric"
              onChange={(event) => {
                const value = Number(event.target.value);
                setQuantity(Number.isInteger(value) ? Math.max(1, Math.min(maximum, value)) : 1);
                mutation.reset();
              }}
            />
          </label>
        ) : null}
        <div className={styles.desktopAction}>{action}</div>
        {mutation.isError ? <p role="alert">{shopError(t, mutation.error)}</p> : null}
        {mutation.isSuccess ? (
          <PillButton href={`/${locale}/shop/cart`} variant="outline">
            {t('cart')}
          </PillButton>
        ) : null}
        {children}
        <details className={styles.shipping}>
          <summary>{t('shippingInfo')}</summary>
          <p className={styles.preserve}>{product.shippingInfo || t('shippingDefault')}</p>
        </details>
      </div>
      <div className={styles.stickyBar}>
        <span>
          {amount !== null ? formatMoney(amount, currency, locale) : t('unavailablePrice')}
        </span>
        {action}
      </div>
    </div>
  );
}
