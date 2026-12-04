import { handleTelegramBotRequest } from '@/modules/notifications/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = handleTelegramBotRequest;
