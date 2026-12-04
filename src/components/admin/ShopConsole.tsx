'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { commerceOptions } from '@/modules/schema/commerce-constants';
import { shopAdminCopy } from '@/modules/shop/admin-copy';

import styles from './ShopConsole.module.css';

import type { Locale } from '@/i18n/config';
import type { getShopAdminData } from '@/modules/shop/admin';
import type { FormEvent } from 'react';

const fulfillmentStatuses = ['packed', 'shipped', 'delivered'];
function amount(locale: Locale, currency: string, value: number) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value / 100);
}

type AdminData = Awaited<ReturnType<typeof getShopAdminData>>;
export function ShopConsole({ data, locale }: { data: AdminData; locale: Locale }) {
  const t = shopAdminCopy[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values: Record<string, string | number> = {};
    for (const [key, value] of form.entries())
      if (typeof value === 'string')
        values[key] = ['delta', 'orderId'].includes(key) ? Number(value) : value;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`/api/shop/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(values),
        credentials: 'same-origin',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('shop_admin_failed');
      setMessage(t.saved);
      router.refresh();
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={styles.console}>
      <h1>{t.title}</h1>
      <nav className={styles.actions}>
        <Link href="/admin/collections/products">{t.products}</Link>
        <Link href="/admin/collections/stockAdjustments">{t.inventory}</Link>
        <a href={`/api/shop/export?locale=${locale}&page=${data.page}`}>{t.csv}</a>
      </nav>
      <p role="status" aria-live="polite">
        {message}
      </p>
      <section>
        <h2>{t.lowStock}</h2>
        {data.lowStock.length === 0 ? (
          <p>{t.empty}</p>
        ) : (
          <ul>
            {data.lowStock.map((row) => (
              <li key={row.sku}>
                <Link href={`/admin/collections/products/${row.productId}`}>{row.sku}</Link>
                {' · '}
                {t.available}
                {': '}
                {row.stock - row.reserved}
                {' · '}
                {t.reserved}
                {': '}
                {row.reserved}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2>{t.stock}</h2>
        <form className={styles.form} onSubmit={(event) => void submit(event, 'admin-stock')}>
          <label>
            {t.sku}
            <input name="sku" required maxLength={200} list="shop-skus" />
          </label>
          <datalist id="shop-skus">
            {data.products.flatMap((product) =>
              product.variants.map((variant) => (
                <option key={variant.sku} value={variant.sku}>
                  {product.title}
                </option>
              )),
            )}
          </datalist>
          <label>
            {t.quantity}
            <input name="delta" type="number" step={1} required />
          </label>
          <label>
            {t.reason}
            <textarea name="reason" minLength={3} maxLength={1000} required />
          </label>
          <button type="submit" disabled={busy}>
            {t.save}
          </button>
        </form>
      </section>
      <section>
        <h2>{t.orders}</h2>
        {data.orders.length === 0 ? (
          <p>{t.empty}</p>
        ) : (
          data.orders.map((order) => (
            <article key={order.id} className={styles.order}>
              <h3>
                <Link href={`/admin/collections/orders/${order.id}`}>{order.number}</Link>
              </h3>
              <p>
                {commerceOptions([order.status])[0]?.label[locale]}
                {' · '}
                {amount(locale, order.currency, order.total)}
              </p>
              <a href={`/api/shop/packing-slip?id=${order.id}&locale=${locale}`}>{t.packingSlip}</a>
              {['paid', 'packing', 'packed', 'shipped'].includes(order.status) ? (
                <form
                  className={styles.form}
                  onSubmit={(event) => void submit(event, 'admin-order')}
                >
                  <input type="hidden" name="orderId" value={order.id} />
                  <label>
                    {t.status}
                    <select
                      name="status"
                      defaultValue={
                        order.status === 'shipped'
                          ? 'delivered'
                          : order.status === 'packed'
                            ? 'shipped'
                            : 'packed'
                      }
                    >
                      {commerceOptions(fulfillmentStatuses).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label[locale]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t.track}
                    <input
                      name="trackingNumber"
                      defaultValue={order.trackingNumber ?? ''}
                      maxLength={200}
                    />
                  </label>
                  <button type="submit" disabled={busy}>
                    {t.save}
                  </button>
                </form>
              ) : null}
              {['paid', 'packing', 'packed', 'shipped', 'completed', 'delivered'].includes(
                order.status,
              ) ? (
                <form
                  className={styles.form}
                  onSubmit={(event) => void submit(event, 'admin-refund')}
                >
                  <input type="hidden" name="orderId" value={order.id} />
                  <label className={styles.consent}>
                    <input type="checkbox" required />
                    {t.refundConfirm}
                  </label>
                  <button type="submit" disabled={busy}>
                    {t.refund}
                  </button>
                </form>
              ) : null}
            </article>
          ))
        )}
        <nav className={styles.actions}>
          {data.page > 1 ? (
            <Link href={`/admin/shop?page=${data.page - 1}`}>{t.previous}</Link>
          ) : null}
          {data.hasNextPage ? (
            <Link href={`/admin/shop?page=${data.page + 1}`}>{t.next}</Link>
          ) : null}
        </nav>
      </section>
    </main>
  );
}
