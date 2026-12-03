import 'server-only';

import { isEnabled } from '@/config/features';
import { AuthError } from '@/modules/auth/errors';

import { forumError, forumNoStore } from './http';
import { forumContext, readActivity } from './read';
import { forumReadSchemas } from './read-schema';

export async function forumEvents(request: Request): Promise<Response> {
  try {
    if (!isEnabled('forum') || !isEnabled('realtime')) throw new AuthError('forbidden', 404);
    const parsed = forumReadSchemas.activity.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) throw new AuthError('validation', 400);
    const input = parsed.data;
    const context = await forumContext(request.headers);
    const first = await readActivity(context.payload, context.req, input);
    const encoder = new TextEncoder();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let close: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let abortHandler: (() => void) | undefined;
    const cleanup = () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(close);
      if (abortHandler) request.signal.removeEventListener('abort', abortHandler);
    };
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const stop = () => {
          if (stopped) return;
          cleanup();
          controller.close();
        };
        abortHandler = stop;
        request.signal.addEventListener('abort', stop, { once: true });
        if (request.signal.aborted) {
          stop();
          return;
        }
        const send = (count: number) =>
          controller.enqueue(
            encoder.encode(`event: replies\ndata: ${JSON.stringify({ count })}\n\n`),
          );
        send(first.count);
        const poll = async () => {
          if (stopped) return;
          try {
            // Re-authenticate so expiry, mutes and publication changes apply to open connections.
            const current = await forumContext(request.headers);
            const result = await readActivity(current.payload, current.req, input);
            if (stopped) return;
            send(result.count);
            timer = setTimeout(() => {
              void poll();
            }, 5000);
          } catch {
            stop();
          }
        };
        timer = setTimeout(() => {
          void poll();
        }, 5000);
        close = setTimeout(() => {
          request.signal.removeEventListener('abort', stop);
          stop();
        }, 55000);
      },
      cancel() {
        cleanup();
      },
    });
    return new Response(stream, {
      headers: {
        ...forumNoStore,
        'content-type': 'text/event-stream',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
      },
    });
  } catch (error) {
    return forumError(error);
  }
}
