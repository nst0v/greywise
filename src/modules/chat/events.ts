import 'server-only';

import { forumNoStore } from '@/modules/forum/http';

import { subscribeToChat } from './signals';

export function chatEvents(request: Request) {
  const encoder = new TextEncoder();
  let cleanup: (() => void) | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let stopped = false;
      const write = (value: string) => {
        if (stopped) return;
        if ((controller.desiredSize ?? 0) <= 0) {
          stop();
          return;
        }
        controller.enqueue(encoder.encode(value));
      };
      function stop() {
        if (stopped) return;
        cleanup?.();
        controller.close();
      }
      const unsubscribe = subscribeToChat(() => write('data: changed\n\n'));
      const keepAlive = setInterval(() => write(': ping\n\n'), 15000);
      const expiry = setTimeout(stop, 55000);
      cleanup = () => {
        stopped = true;
        clearInterval(keepAlive);
        clearTimeout(expiry);
        request.signal.removeEventListener('abort', stop);
        unsubscribe();
      };
      request.signal.addEventListener('abort', stop, { once: true });
      if (request.signal.aborted) stop();
      else write('retry: 1500\n\n');
    },
    cancel() {
      cleanup?.();
    },
  });
  return new Response(stream, {
    headers: {
      ...forumNoStore,
      'content-type': 'text/event-stream',
      'cache-control': 'private, no-store, no-transform',
      'x-accel-buffering': 'no',
    },
  });
}
