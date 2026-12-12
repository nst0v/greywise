import { handleChatRequest } from '@/modules/chat/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  return handleChatRequest(request, 'events');
}
