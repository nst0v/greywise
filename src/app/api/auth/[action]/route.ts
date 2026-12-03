import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { handleAuthPost } from '@/modules/auth/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  return handleAuthPost(request, (await context.params).action);
}
export async function GET(_request: Request, context: { params: Promise<{ action: string }> }) {
  if ((await context.params).action !== 'config')
    return Response.json({ ok: false }, { status: 404 });
  return Response.json(
    { telegramBotUsername: env.TELEGRAM_BOT_USERNAME ?? null, vk: isEnabled('authVk') },
    { headers: { 'cache-control': 'no-store' } },
  );
}
