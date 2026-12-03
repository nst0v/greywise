import { deliverFanMedia } from '@/modules/fan-uploads/delivery';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return deliverFanMedia(request, (await params).id);
}
