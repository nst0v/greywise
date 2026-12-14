'use client';

import { ArrowDownUp, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { startTransition, useOptimistic, useState, useSyncExternalStore } from 'react';

import { PillButton } from '@/components/ui/primitives';
import { currencies } from '@/i18n/config';
import { shopCatalogHref } from '@/modules/shop/catalog-filters';

import styles from './catalog-controls.module.css';

import type { Locale } from '@/i18n/config';
import type { ShopCatalog, ShopFilters } from '@/modules/shop/view-types';

type Options = Pick<ShopCatalog, 'categories' | 'sizes' | 'filters'>;
const subscribe = () => () => undefined;

function FilterForm({
  filters,
  categories,
  sizes,
  apply,
}: Options & { apply: (next: ShopFilters) => void }) {
  const t = useTranslations('shop');
  const [category, setCategory] = useState(filters.category ?? '');
  const [size, setSize] = useState(filters.size ?? '');
  const [currency, setCurrency] = useState(filters.currency);
  const [min, setMin] = useState(filters.min?.toString() ?? '');
  const [max, setMax] = useState(filters.max?.toString() ?? '');
  const [inStock, setInStock] = useState(filters.inStock);
  const [submitted, setSubmitted] = useState(false);
  const inverted = Boolean(min && max && Number(min) > Number(max));
  const sizeOptions = size && !sizes.includes(size) ? [...sizes, size] : sizes;
  const categoryOptions = categories.map((row) => ({ value: String(row.id), label: row.title }));
  if (category && !categoryOptions.some((option) => option.value === category)) {
    categoryOptions.push({ value: category, label: category });
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (inverted) {
          setSubmitted(true);
          event.currentTarget.querySelector<HTMLInputElement>('input[name="max"]')?.focus();
          return;
        }
        apply({
          category: category || undefined,
          size: size || undefined,
          currency,
          min: min ? Number(min) : undefined,
          max: max ? Number(max) : undefined,
          inStock,
          sort: filters.sort,
        });
      }}
      onReset={(event) => {
        event.preventDefault();
        setCategory('');
        setSize('');
        setMin('');
        setMax('');
        setInStock(false);
        setSubmitted(false);
      }}
    >
      <div className={styles.fields}>
        {categoryOptions.length ? (
          <fieldset>
            <legend>{t('category')}</legend>
            <div className={styles.options}>
              {[{ value: '', label: t('allCategories') }, ...categoryOptions].map(
                ({ value, label }) => (
                  <label key={value}>
                    <input
                      className="sr-only"
                      type="radio"
                      name="category"
                      value={value}
                      checked={category === value}
                      onChange={() => setCategory(value)}
                    />
                    <span>{label}</span>
                  </label>
                ),
              )}
            </div>
          </fieldset>
        ) : null}
        {sizeOptions.length ? (
          <fieldset>
            <legend>{t('size')}</legend>
            <div className={styles.options}>
              {['', ...sizeOptions].map((value) => (
                <label key={value}>
                  <input
                    className="sr-only"
                    type="radio"
                    name="size"
                    value={value}
                    checked={size === value}
                    onChange={() => setSize(value)}
                  />
                  <span>{value === 'ONE SIZE' ? t('oneSize') : value || t('allSizes')}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        <fieldset>
          <legend className="sr-only">{t('price')}</legend>
          <div className={styles.priceHeader}>
            <span aria-hidden="true">{t('price')}</span>
            <div role="radiogroup" aria-label={t('currency')} className={styles.currency}>
              {currencies.map((code) => (
                <label key={code}>
                  <input
                    className="sr-only"
                    name="currency"
                    type="radio"
                    value={code}
                    checked={currency === code}
                    onChange={() => setCurrency(code)}
                  />
                  <span>{code}</span>
                </label>
              ))}
            </div>
          </div>
          <div className={styles.prices}>
            <label>
              {t('minPrice')}
              <input
                type="number"
                inputMode="decimal"
                name="min"
                min="0"
                max="1000000000"
                step="0.01"
                value={min}
                onChange={(event) => setMin(event.target.value)}
              />
            </label>
            <label>
              {t('maxPrice')}
              <input
                type="number"
                inputMode="decimal"
                name="max"
                min="0"
                max="1000000000"
                step="0.01"
                value={max}
                onChange={(event) => setMax(event.target.value)}
                aria-invalid={submitted && inverted}
                aria-describedby={submitted && inverted ? 'price-error' : undefined}
              />
            </label>
          </div>
          {submitted && inverted ? (
            <p id="price-error" role="alert">
              {t('invalidRange')}
            </p>
          ) : null}
        </fieldset>
        <label className={styles.stock}>
          <input
            name="inStock"
            type="checkbox"
            checked={inStock}
            onChange={(event) => setInStock(event.target.checked)}
          />
          {t('inStock')}
        </label>
      </div>
      <footer className={styles.footer}>
        <button type="reset">{t('reset')}</button>
        <PillButton type="submit" variant="olive">
          {t('filter')}
        </PillButton>
      </footer>
    </form>
  );
}

export function CatalogControls({
  locale,
  count,
  ...options
}: Options & { locale: Locale; count: number }) {
  const t = useTranslations('shop');
  const router = useRouter();
  // A native select can otherwise accept a change before React attaches its handler.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useOptimistic(options.filters);
  function navigate(next: ShopFilters) {
    setOpen(false);
    startTransition(() => {
      setFilters(next);
      router.push(shopCatalogHref(locale, next), { scroll: false });
    });
  }
  const sorts = {
    newest: t('sortNewest'),
    priceAsc: t('sortPriceAsc'),
    priceDesc: t('sortPriceDesc'),
  };
  return (
    <div className={styles.controls}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className={styles.toggle} disabled={!ready}>
          <SlidersHorizontal aria-hidden="true" size={18} />
          {t('filters')}
          {count > 0 ? <span aria-hidden="true">{count}</span> : null}
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="brand-overlay" />
          <Dialog.Content className={styles.drawer} aria-describedby={undefined}>
            <div className={styles.heading}>
              <Dialog.Title>{t('filters')}</Dialog.Title>
              <Dialog.Close aria-label={t('close')}>
                <X aria-hidden="true" />
              </Dialog.Close>
            </div>
            <FilterForm {...options} filters={filters} apply={navigate} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <label className={styles.sort}>
        <ArrowDownUp size={18} aria-hidden="true" />
        <span aria-hidden="true">{sorts[filters.sort]}</span>
        <ChevronDown size={16} aria-hidden="true" />
        <select
          name="sort"
          disabled={!ready}
          aria-label={t('sort')}
          value={filters.sort}
          onChange={(event) => {
            const sort = event.target.value;
            if (sort === 'newest' || sort === 'priceAsc' || sort === 'priceDesc')
              navigate({ ...filters, sort });
          }}
        >
          {Object.entries(sorts).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
