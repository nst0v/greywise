import { handlePaymentPost } from '@/modules/payments/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  return handlePaymentPost(request, (await params).action);
}
