import 'server-only';

import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { currencies, locales } from '@/i18n/config';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { requireRole, requireUser } from '@/modules/auth/guards';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { PaymentError } from '@/modules/payments/schema';

import { adjustStock, getShopAdminData } from './admin';
import { changeCart } from './cart';
import { beginCheckout, quoteCheckout } from './checkout';
import { exportOrdersCsv, exportPackingSlip } from './exports';
import { collectShopInterest } from './interests';
import { cancelOrder, updateOrderStatus } from './orders';
import { getShopCart, getShopCatalog, getShopProduct, shopViewer, toShopCart } from './queries';
import { ShopError } from './schema';
import { cartCookie, newCartToken, readCartToken } from './token';

const querySchema = z.object({
  locale: z.enum(locales).default('ru'),
  currency: z.enum(currencies).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const orderSchema = z.object({ orderId: z.number().int().positive() }).strict();
const privateHeaders = { 'cache-control': 'private, no-store' };

export function shopErrorResponse(error: unknown) {
  const known =
    error instanceof ShopError || error instanceof AuthError || error instanceof PaymentError;
  const status = known ? error.status : error instanceof z.ZodError ? 400 : 503;
  return Response.json(
    { ok: false, error: known ? error.code : status === 400 ? 'validation' : 'unavailable' },
    { status, headers: privateHeaders },
  );
}
function assertCheckoutEnabled() {
  if (!isEnabled('shopCheckout')) throw new ShopError('disabled', 404);
}

export async function handleShopGet(request: Request, action: string) {
  try {
    if (!isEnabled('shop')) throw new ShopError('disabled', 404);
    const url = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(url.searchParams));
    if (action === 'product') {
      const slug = z.string().min(1).max(200).parse(url.searchParams.get('slug'));
      const product = await getShopProduct(query.locale, request.headers, slug, query.currency);
      if (!product) throw new ShopError('missing', 404);
      return Response.json(product, { headers: privateHeaders });
    }
    if (action === 'catalog')
      return Response.json(
        await getShopCatalog(query.locale, request.headers, Object.fromEntries(url.searchParams)),
        { headers: privateHeaders },
      );
    if (action === 'cart') {
      assertCheckoutEnabled();
      return Response.json(await getShopCart(query.locale, request.headers, query.currency), {
        headers: privateHeaders,
      });
    }
    const { payload, user } = await requireRole(request.headers, ['admin', 'artist']);
    if (action === 'admin-data')
      return Response.json(await getShopAdminData(payload, user, query.locale, query.page), {
        headers: privateHeaders,
      });
    if (action === 'export')
      return new Response(await exportOrdersCsv(payload, user, query.locale, query.page), {
        headers: {
          ...privateHeaders,
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="greywiese-orders-${query.page}.csv"`,
        },
      });
    if (action === 'packing-slip') {
      const id = z.coerce.number().int().positive().parse(url.searchParams.get('id'));
      const pdf = await exportPackingSlip(payload, user, query.locale, id);
      return new Response(new Uint8Array(pdf), {
        headers: {
          ...privateHeaders,
          'content-type': 'application/pdf',
          'content-disposition': `attachment; filename="order-${id}.pdf"`,
        },
      });
    }
    throw new ShopError('missing', 404);
  } catch (error) {
    return shopErrorResponse(error);
  }
}

export async function handleShopPost(request: Request, action: string) {
  try {
    if (!isEnabled('shop')) throw new ShopError('disabled', 404);
    if (!['interest', 'admin-stock', 'admin-order', 'admin-refund'].includes(action))
      assertCheckoutEnabled();
    assertSameOrigin(request.headers);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { ok: false, error: 'rateLimit' },
        {
          status: 429,
          headers: { ...privateHeaders, 'retry-after': String(limit.retryAfterSeconds) },
        },
      );
    const input = await readAuthJson(request);
    if (action === 'interest')
      return Response.json(await collectShopInterest(request.headers, input), {
        headers: privateHeaders,
      });
    if (action === 'cart') {
      const { payload, user } = await shopViewer(request.headers);
      const token = readCartToken(request.headers) ?? newCartToken();
      const cart = await changeCart(payload, user, token, input);
      return Response.json(
        { ok: true, cart: toShopCart(cart) },
        { headers: { ...privateHeaders, 'set-cookie': cartCookie(token) } },
      );
    }
    if (action === 'checkout') {
      const { payload, user } = await requireUser(request.headers);
      const token = readCartToken(request.headers) ?? newCartToken();
      return Response.json(await beginCheckout(payload, user, token, input), {
        headers: { ...privateHeaders, 'set-cookie': cartCookie(token) },
      });
    }
    if (action === 'quote') {
      const { payload, user } = await requireUser(request.headers);
      return Response.json(
        await quoteCheckout(payload, user, readCartToken(request.headers) ?? newCartToken(), input),
        { headers: privateHeaders },
      );
    }
    if (action === 'cancel') {
      const { payload, user } = await requireUser(request.headers);
      return Response.json(await cancelOrder(payload, user, orderSchema.parse(input)), {
        headers: privateHeaders,
      });
    }
    const { payload, user } = await requireRole(request.headers, ['admin', 'artist']);
    if (action === 'admin-stock')
      return Response.json(await adjustStock(payload, user, input), { headers: privateHeaders });
    if (action === 'admin-order')
      return Response.json(await updateOrderStatus(payload, user, input), {
        headers: privateHeaders,
      });
    if (action === 'admin-refund')
      return Response.json(
        await updateOrderStatus(payload, user, { ...orderSchema.parse(input), status: 'refunded' }),
        { headers: privateHeaders },
      );
    throw new ShopError('missing', 404);
  } catch (error) {
    return shopErrorResponse(error);
  }
}
