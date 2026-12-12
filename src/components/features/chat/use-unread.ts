'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { readCursor, saveCursor } from './session';
import { chatRequest } from './use-chat';

import type { ChatHistory, ChatUnread } from '@/modules/chat/model';

export function useUnread(closed: boolean, page: ChatHistory | undefined) {
  const cursor = useRef<ReturnType<typeof readCursor>>(undefined);
  useEffect(() => {
    if (closed || !page) return;
    const latest = page.entries[0]?.id ?? 0;
    cursor.current = { latest, viewer: page.viewer.id };
    saveCursor(cursor.current);
  }, [closed, page]);
  const count = useQuery<number>({
    queryKey: ['chat-unread', closed],
    enabled: closed,
    gcTime: 0,
    retry: false,
    refetchInterval: (query) => (query.state.error?.message === 'missing' ? false : 10000),
    queryFn: async ({ signal }) => {
      const baseline = cursor.current ?? readCursor();
      const result = await chatRequest<ChatUnread>(
        `/api/chat?unread=${baseline?.latest ?? 'latest'}`,
        undefined,
        signal,
      );
      if (signal.aborted) return 0;
      if (!baseline || baseline.viewer !== result.viewer) {
        cursor.current = { viewer: result.viewer, latest: result.latest };
        saveCursor(cursor.current);
        return 0;
      }
      return result.count;
    },
  });
  return {
    count: closed ? (count.data ?? 0) : 0,
    missing: closed && count.error?.message === 'missing',
  };
}
