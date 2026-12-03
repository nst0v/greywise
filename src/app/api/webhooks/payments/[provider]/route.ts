import { handlePaymentWebhook } from '@/modules/payments/webhooks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  return handlePaymentWebhook(request, (await params).provider);
}
