import { paymentReceipt } from '@/modules/payments/receipts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return paymentReceipt(request, Number((await params).id));
}
