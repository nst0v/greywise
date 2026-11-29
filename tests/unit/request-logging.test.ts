import { describe, expect, it, vi } from 'vitest';

import { withRequestLogging } from '@/lib/request-logging';

describe('HTTP request correlation', () => {
  it('passes the same generated ID to the handler and response without consuming a write body', async () => {
    let handlerId: string | null = null;
    const handler = withRequestLogging(async (request, args: { path: string }) => {
      handlerId = request.headers.get('x-request-id');
      expect(args.path).toBe('test');
      expect(await request.json()).toEqual({ example: true });
      return Response.json({ ok: true }, { status: 201 });
    });
    const response = await handler(
      new Request('http://localhost:3000/api/example', {
        method: 'POST',
        body: JSON.stringify({ example: true }),
      }),
      { path: 'test' },
    );
    expect(response.status).toBe(201);
    expect(handlerId).toMatch(/^[0-9a-f-]{36}$/u);
    expect(response.headers.get('x-request-id')).toBe(handlerId);
  });

  it('preserves a valid upstream request ID for reads', async () => {
    const handler = withRequestLogging(() => Promise.resolve(new Response(null, { status: 204 })));
    const response = await handler(
      new Request('http://localhost:3000/api/media', {
        headers: { 'x-request-id': 'upstream-read-id' },
      }),
      undefined,
    );
    expect(response.headers.get('x-request-id')).toBe('upstream-read-id');
  });

  it('preserves exceptions so Next and Payload retain their error behavior', async () => {
    const error = new Error('private-diagnostic');
    const handler = withRequestLogging(vi.fn().mockRejectedValue(error));
    await expect(handler(new Request('http://localhost:3000/api/media'), undefined)).rejects.toBe(
      error,
    );
  });
});
