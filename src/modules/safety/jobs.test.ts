import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/env', () => ({
  env: {
    PAYLOAD_SECRET: 'test-secret',
    NEXT_PUBLIC_SITE_URL: 'https://greywiese.invalid',
    TELEGRAM_BOT_TOKEN: 'test-token',
  },
}));

import { safetyTasks } from './jobs';

import type { PayloadRequest, TaskConfig } from 'payload';

const sendEmail = vi.fn().mockResolvedValue(undefined);
const find = vi.fn().mockResolvedValue({ docs: [{ id: 8, targetUser: 3 }] });
const findByID = vi.fn();
const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
});
async function run(user: object) {
  findByID.mockResolvedValue(user);
  const task = safetyTasks[0];
  if (typeof task?.handler !== 'function') throw new Error('Missing safety task');
  const req = { payload: { find, findByID, sendEmail } } as unknown as PayloadRequest;
  return task.handler({ input: { actionId: 8 }, req } as Parameters<
    Exclude<TaskConfig['handler'], string | undefined>
  >[0]);
}
it('emails an appeal-only link to a verified banned fan without restoring login', async () => {
  await run({
    id: 3,
    email: 'fan@greywiese.test',
    locale: 'uk',
    _verified: true,
    bannedAt: new Date().toISOString(),
  });
  expect(sendEmail).toHaveBeenCalledWith(
    expect.objectContaining({
      to: 'fan@greywiese.test',
      text: expect.stringContaining('/uk/account/safety/appeal?token='),
    }),
  );
  expect(fetchMock).not.toHaveBeenCalled();
});
it('uses a linked Telegram identity when no verified email is available', async () => {
  await run({
    id: 3,
    email: 'unverified@greywiese.invalid',
    locale: 'ru',
    _verified: false,
    telegramId: '123',
  });
  expect(sendEmail).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledWith(
    'https://api.telegram.org/bottest-token/sendMessage',
    expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining('account/safety/appeal'),
    }),
  );
});
it('never sends private appeal links to unverified email or deleted accounts', async () => {
  await run({ id: 3, email: 'unverified@greywiese.invalid', locale: 'ru', _verified: false });
  await run({
    id: 3,
    email: 'gone@greywiese.invalid',
    locale: 'ru',
    _verified: true,
    deletedAt: new Date().toISOString(),
  });
  expect(sendEmail).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});
