import { handleForumGet, handleForumPost } from '@/modules/forum/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ action: string }> };
export async function GET(request: Request, { params }: Context) {
  return handleForumGet(request, (await params).action);
}
export async function POST(request: Request, { params }: Context) {
  return handleForumPost(request, (await params).action);
}
