import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ deliver: vi.fn() }));
vi.mock('@/modules/notifications/delivery', () => ({ deliverNotification: mocks.deliver }));
vi.mock('@/modules/payments/transaction', () => ({
  relationId: (value: number | { id: number }) => (typeof value === 'number' ? value : value.id),
  paymentTransaction: async (
    payload: Payload,
    _user: number,
    run: (req: PayloadRequest) => Promise<unknown>,
  ) => run({ payload } as PayloadRequest),
}));

import { safetyTasks } from './jobs';

import type { Payload, PayloadRequest, TaskConfig } from 'payload';

type Row = Record<string, unknown> & { id: number };
let user: Row;
let notifications: Row[];
const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
  const row = { ...data, id: notifications.length + 10 };
  notifications.push(row);
  return row;
});
const find = vi.fn(async ({ collection }: { collection: string }) => ({
  docs:
    collection === 'moderationActions' ? [{ id: 8, targetUser: 3, action: 'ban' }] : notifications,
}));
const findByID = vi.fn(async () => user);
beforeEach(() => {
  vi.clearAllMocks();
  notifications = [];
  user = {
    id: 3,
    email: 'fan@greywiese.test',
    locale: 'uk',
    _verified: true,
    bannedAt: new Date().toISOString(),
  };
});
async function run() {
  const task = safetyTasks[0];
  if (typeof task?.handler !== 'function') throw new Error('Missing safety task');
  const payload = { find, findByID, create } as unknown as Payload;
  return task.handler({ input: { actionId: 8 }, req: { payload } } as Parameters<
    Exclude<TaskConfig['handler'], string | undefined>
  >[0]);
}
it('reuses one durable notification when a completed or retried appeal job repeats', async () => {
  await run();
  await run();
  expect(create).toHaveBeenCalledOnce();
  expect(notifications[0]).toMatchObject({
    user: 3,
    type: 'moderation',
    dedupeKey: 'safety:appeal:8',
    payload: { kind: 'appealLink', actionId: 8, channels: ['email'] },
  });
  expect(JSON.stringify(notifications)).not.toContain('token=');
  expect(mocks.deliver.mock.calls.map((call) => call[1])).toEqual([10, 10]);
});
it('uses the ordinary opted-in Telegram delivery path when no verified email is available', async () => {
  user._verified = false;
  await run();
  expect(notifications[0]?.payload).toMatchObject({ channels: ['telegram'] });
});
it.each(['deletedAt', 'anonymizedAt'])(
  'never queues an appeal for a recipient with %s',
  async (field) => {
    user[field] = new Date().toISOString();
    await run();
    expect(create).not.toHaveBeenCalled();
    expect(mocks.deliver).not.toHaveBeenCalled();
  },
);
