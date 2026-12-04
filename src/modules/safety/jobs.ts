import { z } from 'zod';

import { portal } from '@/config/portal';
import { env } from '@/lib/env';
import { onDomainEvent } from '@/lib/events';

import { signAppealToken } from './appeal-token';
import { relationId } from './policy';

import type { TaskConfig } from 'payload';

const mailCopy = {
  ru: {
    subject: 'Решение модератора и как его обжаловать',
    body: 'Вы можете попросить другого модератора пересмотреть решение. Ссылка открывает только форму обращения, даже если аккаунт заблокирован.',
    link: 'Попросить пересмотр',
  },
  uk: {
    subject: 'Як оскаржити рішення модератора',
    body: 'Якщо ви не згодні з рішенням, звернення розгляне інший модератор. За посиланням можна надіслати звернення навіть із заблокованим обліковим записом.',
    link: 'Подати звернення',
  },
};
export const safetyTasks: TaskConfig[] = [
  {
    slug: 'safety-appeal-link',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    inputSchema: [
      { name: 'actionId', type: 'number', required: true, label: { ru: 'Решение', uk: 'Рішення' } },
    ],
    handler: async ({ input, req }) => {
      const actionId = Number(Reflect.get(Object(input), 'actionId'));
      if (!Number.isSafeInteger(actionId) || actionId < 1)
        throw new Error('Invalid appeal notification job');
      const result = await req.payload.find({
        collection: 'moderationActions',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { id: { equals: actionId } },
      });
      const action = result.docs[0];
      if (!action?.targetUser) return { output: {} };
      const user = await req.payload.findByID({
        collection: 'users',
        id: relationId(action.targetUser),
        req,
        overrideAccess: true,
        depth: 0,
        select: {
          email: true,
          _verified: true,
          telegramId: true,
          locale: true,
          deletedAt: true,
          anonymizedAt: true,
        },
      });
      if (user.deletedAt || user.anonymizedAt) return { output: {} };
      const token = signAppealToken(
        action.id,
        user.id,
        env.PAYLOAD_SECRET,
        portal.legal.appealLinkHours,
      );
      const url = new URL(`/${user.locale}/account/safety/appeal`, env.NEXT_PUBLIC_SITE_URL);
      url.searchParams.set('token', token);
      const copy = mailCopy[user.locale];
      if (user.email && user._verified && !user.email.endsWith('.invalid'))
        await req.payload.sendEmail({
          to: user.email,
          subject: copy.subject,
          text: `${copy.body}\n\n${action.reason}\n\n${copy.link}: ${url.toString()}`,
        });
      else if (user.telegramId && env.TELEGRAM_BOT_TOKEN) {
        const response = await fetch(
          `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              chat_id: user.telegramId,
              text: `${copy.subject}\n\n${copy.body}\n\n${action.reason}`,
              reply_markup: { inline_keyboard: [[{ text: copy.link, url: url.toString() }]] },
            }),
            signal: AbortSignal.timeout(5000),
          },
        );
        if (!response.ok) throw new Error('Appeal link delivery failed');
        const result: unknown = await response.json();
        if (!z.object({ ok: z.literal(true) }).safeParse(result).success)
          throw new Error('Appeal link delivery failed');
      }

      return { output: {} };
    },
  },
];
let registered = false;
export function registerSafetyListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      event.collection !== 'moderationActions' ||
      event.operation !== 'create' ||
      !['warn', 'mute', 'ban', 'shadowBan', 'hide', 'delete', 'revokeTrust'].includes(
        String(event.doc.action),
      )
    )
      return;
    await event.req.payload.jobs.queue({
      task: 'safety-appeal-link',
      req: event.req,
      overrideAccess: true,
      input: { actionId: Number(event.id) },
    });
  });
}
