import { handlePollWrite } from '@/modules/polls/http';

export function POST(request: Request) {
  return handlePollWrite(request, 'vote');
}
