import { createServer } from 'node:net';

import { nodemailerAdapter } from '@payloadcms/email-nodemailer';
import { expect, it } from 'vitest';

import { smtpTransportOptions } from '@/lib/mail';

import type { Socket } from 'node:net';
import type { Payload } from 'payload';

it('abandons a stalled local SMTP greeting instead of holding a delivery transaction for minutes', async () => {
  const sockets = new Set<Socket>();
  const server = createServer((socket) => sockets.add(socket));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing local SMTP port');
  try {
    const adapter = await nodemailerAdapter({
      defaultFromAddress: 'sender@example.invalid',
      defaultFromName: 'Synthetic portal',
      skipVerify: true,
      transportOptions: {
        ...smtpTransportOptions,
        host: '127.0.0.1',
        port: address.port,
        secure: false,
        auth: undefined,
      },
    });
    const sender = adapter({ payload: {} as Payload });
    const started = performance.now();
    await expect(
      sender.sendEmail({
        to: 'recipient@example.invalid',
        subject: 'Synthetic timeout check',
        text: 'Not transmitted.',
      }),
    ).rejects.toMatchObject({ code: 'ETIMEDOUT' });
    expect(performance.now() - started).toBeLessThan(8000);
  } finally {
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}, 15_000);
