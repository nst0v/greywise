import { forumEvents } from '@/modules/forum/realtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  return forumEvents(request);
}
