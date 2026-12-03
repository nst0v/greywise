import { describe, expect, it } from 'vitest';

import { readBoundedBody } from './request-body';

const request = (parts: string[], contentLength?: number) =>
  new Request('https://portal.invalid', {
    method: 'POST',
    headers: contentLength === undefined ? {} : { 'content-length': String(contentLength) },
    body: new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    }),
    duplex: 'half',
  } as RequestInit);

describe('bounded auth/account bodies', () => {
  it('accepts an exact byte boundary and an empty body', async () => {
    expect(Buffer.from(await readBoundedBody(request(['ї', 'a']), 3)).toString()).toBe('їa');
    expect(await readBoundedBody(new Request('https://portal.invalid'), 3)).toHaveLength(0);
  });
  it('rejects chunked oversize bodies and false or excessive content lengths', async () => {
    for (const input of [request(['aa', 'aa']), request(['aaaa'], 1), request(['a'], 4)])
      await expect(readBoundedBody(input, 3)).rejects.toMatchObject({ status: 413 });
  });
});
