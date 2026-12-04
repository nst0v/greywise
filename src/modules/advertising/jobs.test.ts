import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/notifications/telegram-api', () => ({
  sendTelegramNotification: vi.fn(async () => 'sent'),
}));

import { sendTelegramNotification } from '@/modules/notifications/telegram-api';

import { notifyAdLead } from './jobs';

import type { Payload } from 'payload';

describe('artist lead notifications', () => {
  beforeEach(() => vi.mocked(sendTelegramNotification).mockClear());
  it('emails and messages the artist while receipts prevent repeated deliveries', async () => {
    const sendEmail = vi.fn(async () => ({}));
    const execute = vi.fn(async () => ({ rows: [] }));
    const lead = { id: 1, company: 'Fixture studio', deliveryReceipts: [] as string[] };
    const payload = {
      findByID: vi.fn(async () => lead),
      sendEmail,
      find: vi.fn(async ({ collection }: { collection: string }) =>
        collection === 'users'
          ? { docs: [{ id: 4, locale: 'uk', email: 'artist@example.invalid' }], hasNextPage: false }
          : { docs: [{ chatId: 'fixture-chat' }], hasNextPage: false },
      ),
      db: { drizzle: { execute } },
    } as unknown as Payload;
    await notifyAdLead(payload, 1);
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'artist@example.invalid',
        subject: 'Новий запит на співпрацю',
      }),
    );
    expect(sendTelegramNotification).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledTimes(2);
    lead.deliveryReceipts = ['email:4', 'telegram:4'];
    await notifyAdLead(payload, 1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendTelegramNotification).toHaveBeenCalledTimes(1);
  });
  it('delivers Telegram during an SMTP outage and retries only the failed channel', async () => {
    const lead = { id: 2, company: 'Fixture studio', deliveryReceipts: [] as string[] };
    const sendEmail = vi
      .fn()
      .mockRejectedValueOnce(new Error('smtp_unavailable'))
      .mockResolvedValue({});
    const payload = {
      findByID: async () => lead,
      sendEmail,
      find: async ({ collection }: { collection: string }) =>
        collection === 'users'
          ? { docs: [{ id: 5, locale: 'ru', email: 'artist@example.invalid' }], hasNextPage: false }
          : { docs: [{ chatId: 'fixture-chat' }], hasNextPage: false },
      db: { drizzle: { execute: vi.fn(async () => ({ rows: [] })) } },
    } as unknown as Payload;
    await expect(notifyAdLead(payload, 2)).rejects.toThrow('advertising_delivery_failed');
    expect(sendTelegramNotification).toHaveBeenCalledTimes(1);
    lead.deliveryReceipts = ['telegram:5'];
    await notifyAdLead(payload, 2);
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendTelegramNotification).toHaveBeenCalledTimes(1);
  });
});
