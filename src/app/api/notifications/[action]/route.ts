import { notificationGet, notificationPost } from '@/modules/notifications/inbox-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ action: string }> };
export async function GET(request: Request, { params }: Context) {
  return notificationGet(request, (await params).action);
}
export async function POST(request: Request, { params }: Context) {
  return notificationPost(request, (await params).action);
}
