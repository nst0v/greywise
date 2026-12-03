import { handleFanGet, handleFanPost } from '@/modules/fan-uploads/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ action: string }> };
export async function GET(request: Request, { params }: Context) {
  return handleFanGet(request, (await params).action);
}
export async function POST(request: Request, { params }: Context) {
  return handleFanPost(request, (await params).action);
}
