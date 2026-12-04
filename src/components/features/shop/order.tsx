import { LocalDate } from '@/components/ui/local-date';
import { PillButton } from '@/components/ui/primitives';

import { formatMoney } from '../payments/format';

import { CancelOrder, RefreshOrder } from './actions';
import styles from './shop.module.css';

import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { ShopOrder } from '@/modules/shop/view-types';

export function Order({
  order,
  locale,
  t,
}: {
  order: ShopOrder;
  locale: Locale;
  t: NamespacedTranslator<'shop'>;
}) {
  const statusLabels = {
    pending: t('status.pending'),
    paid: t('status.paid'),
    packed: t('status.packed'),
    packing: t('status.packing'),
    shipped: t('status.shipped'),
    delivered: t('status.delivered'),
    completed: t('status.completed'),
    canceled: t('status.canceled'),
    refunded: t('status.refunded'),
  };
  const money = (amount: number) => formatMoney(amount, order.currency, locale);
  const timeline = order.timeline.length
    ? order.timeline
    : [{ status: order.status, at: order.createdAt }];
  return (
    <div className={styles.checkoutGrid}>
      <div>
        <section className={styles.panel}>
          <h2>{t('orderStatus')}</h2>
          <p className={styles.price}>{statusLabels[order.status]}</p>
          <ol className={styles.timeline}>
            {timeline.map((step, index) => (
              <li key={`${step.at}:${index}`}>
                <strong>{statusLabels[step.status]}</strong>
                <LocalDate value={step.at} locale={locale} />
              </li>
            ))}
          </ol>
          {order.trackingNumber ? <p>{t('tracking', { number: order.trackingNumber })}</p> : null}
          <RefreshOrder />
        </section>
        {order.status === 'pending' || order.status === 'paid' ? (
          <CancelOrder id={order.id} />
        ) : null}
      </div>
      <aside className={styles.summary}>
        <h2>{t('summary')}</h2>
        <ul className={styles.orderItems}>
          {order.items.map((item) => (
            <li key={item.sku}>
              <span>
                {item.titleSnapshot}
                <small>{t('units', { count: item.qty })}</small>
              </span>
              <span>{money(item.price * item.qty)}</span>
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>{t('subtotal')}</dt>
            <dd>{money(order.subtotal)}</dd>
          </div>
          <div>
            <dt>{t('discount')}</dt>
            <dd>{money(order.discount)}</dd>
          </div>
          <div>
            <dt>{t('shipping')}</dt>
            <dd>{money(order.shippingCost)}</dd>
          </div>
          <div className={styles.total}>
            <dt>{t('total')}</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
        <PillButton href={`/${locale}/shop`} variant="outline">
          {t('continueShopping')}
        </PillButton>
      </aside>
    </div>
  );
}
