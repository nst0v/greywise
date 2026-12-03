import 'server-only';

import { render } from '@react-email/components';
import { createTranslator } from 'next-intl';

import { loadNamespace } from '@/i18n/messages';
import { requireUser } from '@/modules/auth/guards';

import { relationId } from './transaction';

export async function paymentReceipt(request: Request, id: number) {
  try {
    const { payload, user, req } = await requireUser(request.headers);
    if (!Number.isSafeInteger(id) || id < 1) return new Response(null, { status: 404 });
    const payment = await payload.findByID({
      collection: 'payments',
      id,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (relationId(payment.user) !== user.id || !['succeeded', 'refunded'].includes(payment.status))
      return new Response(null, { status: 404 });
    const locale = user.locale;
    const t = createTranslator({
      locale,
      messages: { payments: await loadNamespace(locale, 'payments') },
      namespace: 'payments',
    });
    const amount = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: payment.currency,
    }).format(payment.amount / 100);
    const date = new Intl.DateTimeFormat(locale, {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: user.timezone,
    }).format(new Date(payment.paidAt ?? payment.createdAt));
    const html = await render(
      <html lang={locale}>
        <body>
          <h1>{t('receiptConfirmation')}</h1>
          {payment.provider === 'fake' ? <p>{t('receiptTest')}</p> : null}
          <p>{t('paymentNumber', { id: payment.id })}</p>
          <dl>
            <dt>{t('currentAmount')}</dt>
            <dd>{amount}</dd>
            <dt>{t('paidAt')}</dt>
            <dd>{date}</dd>
            <dt>{t('receipt')}</dt>
            <dd>{t(`status.${payment.status}`)}</dd>
          </dl>
        </body>
      </html>,
    );
    return new Response(html, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'content-disposition': `attachment; filename="payment-${id}.html"`,
        'cache-control': 'private, no-store',
        'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
        'x-content-type-options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 404, headers: { 'cache-control': 'private, no-store' } });
  }
}
