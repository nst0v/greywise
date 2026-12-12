'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import type { Locale } from '@/i18n/config';
import type { mutateQuestion } from '@/modules/questions/mutations';
import type { QuestionTab } from '@/modules/questions/policy';
import type { QuestionPage } from '@/modules/questions/read';

type Action = Parameters<typeof mutateQuestion>[0];
type Result = Awaited<ReturnType<typeof mutateQuestion>>;
type Command = { action: Action; data: object };

export async function fetchQuestions(locale: Locale, tab: QuestionTab, cursor: string | undefined) {
  const search = new URLSearchParams({ locale, tab, ...(cursor ? { cursor } : {}) });
  const response = await fetch(`/api/questions/list?${search.toString()}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('unavailable');
  return response.json() as Promise<QuestionPage>;
}
export function useQuestionMutation(onSuccess?: (result: Result, command: Command) => void) {
  const cache = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async ({ action, data }: Command) => {
      const response = await fetch(`/api/questions/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(30000),
      });
      const result = (await response.json()) as Result | { error: string };
      if ('error' in result)
        throw new Error(
          result.error === 'rulesRequired'
            ? 'rules'
            : response.status === 409
              ? 'conflict'
              : response.status === 400
                ? 'validation'
                : 'error',
        );
      if (!response.ok) throw new Error('error');
      return result;
    },
    onSettled: async (result, _error, command) => {
      await cache.invalidateQueries({ queryKey: ['questions'] });
      if (!result) return;
      if ('collection' in result) {
        window.location.assign(`/admin/collections/${result.collection}/${result.id}`);
        return;
      }
      onSuccess?.(result, command);
      if (command.action !== 'submit') router.refresh();
    },
  });
}
