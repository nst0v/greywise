import { handleAccountGet, handleAccountPost } from '@/modules/account/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ action: string }> };
export async function GET(request: Request, { params }: Context) {
  return handleAccountGet(request, (await params).action);
}
export async function POST(request: Request, { params }: Context) {
  return handleAccountPost(request, (await params).action);
}
