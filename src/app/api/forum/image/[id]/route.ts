import { deliverForumImage } from '@/modules/forum/image';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return deliverForumImage(request, (await params).id);
}
