'use client';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import type { DemoLine } from './use-scene';
import type { ChatHistory } from '@/modules/chat/model';

function networkChanges(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}
const online = () => navigator.onLine;

export async function chatRequest<T>(
  path: string,
  input?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch(path, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    cache: 'no-store',
    ...(input === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }),
  });
  if (!response.ok) {
    if (response.status === 404) throw new Error('missing');
    const data: unknown = await response.json();
    throw new Error(
      data && typeof data === 'object' && 'error' in data ? String(data.error) : 'unavailable',
    );
  }
  return response.json() as Promise<T>;
}
const key = ['chat'] as const;
export function useChat(enabled: boolean, demo: DemoLine[]) {
  const client = useQueryClient();
  const pathname = usePathname();
  const available = useSyncExternalStore(networkChanges, online, () => true);
  const [connected, setConnected] = useState(false);
  const history = useInfiniteQuery({
    enabled,
    // Drop the previous reader's history when the window is switched off.
    // A login or a logout may happen before it is opened again.
    queryKey: enabled ? key : ['chat-disabled'],
    gcTime: 0,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) =>
      chatRequest<ChatHistory>(
        pageParam ? `/api/chat?before=${pageParam}` : '/api/chat',
        undefined,
        signal,
      ),
    getNextPageParam: (last) => last.before,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      query.state.error?.message === 'missing' ? false : connected ? 30000 : 5000,
  });
  const missing = history.error?.message === 'missing';
  const refresh = useCallback(async () => {
    await client.invalidateQueries({ queryKey: key });
  }, [client]);
  const ready = enabled && Boolean(history.data) && !missing;
  useEffect(() => {
    if (!ready || !available || !('EventSource' in window)) return;
    let source: EventSource | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const schedule = () => {
      if (timer || stopped) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (client.isFetching({ queryKey: key })) schedule();
        else void refresh();
      }, 250);
    };
    const connect = () => {
      source?.close();
      setConnected(false);
      if (document.hidden) return;
      source = new EventSource('/api/chat/events');
      source.onopen = () => {
        setConnected(true);
        schedule();
      };
      source.onmessage = schedule;
      source.onerror = () => setConnected(false);
    };
    connect();
    document.addEventListener('visibilitychange', connect);
    return () => {
      stopped = true;
      clearTimeout(timer);
      source?.close();
      document.removeEventListener('visibilitychange', connect);
    };
  }, [client, ready, refresh, available]);
  // Sign-in and sign-out can also happen without remounting the public layout.
  useEffect(() => {
    if (enabled && client.getQueryData(key)) void refresh();
  }, [client, enabled, pathname, refresh]);
  const page = history.data?.pages[0];
  const entries = useMemo(
    () =>
      history.data?.pages
        .filter((part) => part.viewer.id === page?.viewer.id)
        .flatMap((part) => part.entries)
        .reverse() ?? [],
    [history.data, page],
  );
  const timeline = useMemo(
    () =>
      !page || !demo.length
        ? entries
        : [...entries, ...demo].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [entries, page, demo],
  );
  const reconnecting = !available || history.isError || history.isPaused;
  return { history, entries, timeline, page, refresh, missing, reconnecting };
}
