import { handleSafetyGet, handleSafetyPost } from '@/modules/safety/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ action: string }> };
export async function GET(request: Request, context: Context) {
  return handleSafetyGet(request, (await context.params).action);
}
export async function POST(request: Request, context: Context) {
  return handleSafetyPost(request, (await context.params).action);
}
