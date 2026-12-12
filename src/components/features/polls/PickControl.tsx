'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookmarkCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

export function PickControl({
  id,
  selected,
  canChoose,
}: {
  id: number;
  selected: boolean;
  canChoose: boolean;
}) {
  const t = useTranslations('polls');
  const cache = useQueryClient();
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: async (next: boolean) => {
      const response = await fetch('/api/polls/pick', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, selected: next }),
      });
      if (!response.ok) throw new Error(String(response.status));
      return next;
    },
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ['fans'] });
      router.refresh();
    },
  });
  const marked = mutation.data ?? selected;
  return (
    <>
      {marked && (
        <p className="brand-overline">
          <BookmarkCheck aria-hidden="true" size={18} /> {t('editorPick')}
        </p>
      )}
      {canChoose && (
        <button
          type="button"
          className="pill-button pill-button--outline"
          aria-pressed={marked}
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(!marked)}
        >
          {marked ? t('unpick') : t('pick')}
        </button>
      )}
      {mutation.isError && (
        <p role="alert">{mutation.error.message === '429' ? t('busy') : t('failed')}</p>
      )}
    </>
  );
}
