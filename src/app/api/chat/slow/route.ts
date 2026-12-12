import { handleChatRequest } from '@/modules/chat/http';

export async function POST(request: Request) {
  return handleChatRequest(request, 'slow');
}
