import { handleChatRequest } from '@/modules/chat/http';

export async function GET(request: Request) {
  return handleChatRequest(request, 'list');
}

export async function POST(request: Request) {
  return handleChatRequest(request, 'send');
}
