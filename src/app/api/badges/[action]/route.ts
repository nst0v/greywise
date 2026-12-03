import { handleBadgeGet, handleBadgePost } from '@/modules/badges/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ action: string }> };
export async function GET(request: Request, { params }: Context) {
  return handleBadgeGet(request, (await params).action);
}
export async function POST(request: Request, { params }: Context) {
  return handleBadgePost(request, (await params).action);
}
