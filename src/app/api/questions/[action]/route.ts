import { handleQuestions } from '@/modules/questions/http';

type Context = { params: Promise<{ action: string }> };
async function handle(request: Request, { params }: Context) {
  return handleQuestions(request, (await params).action);
}
export const GET = handle;
export const POST = handle;
