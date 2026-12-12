import { z } from 'zod';

import type { Poll } from '@/payload-types';

const id = z.number().int().positive().max(2147483647);
export const pollIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,9}$/u)
  .transform(Number)
  .pipe(id);
export const pageSchema = z.coerce.number().int().positive().max(10000).catch(1);
export const voteInput = z
  .object({
    pollId: id,
    optionId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/u),
    locale: z.enum(['ru', 'uk']),
  })
  .strict();
export const pickInput = z.object({ id, selected: z.boolean() }).strict();

type LivePoll = Pick<
  Poll,
  '_status' | 'endsAt' | 'deletedAt' | 'publishedAt' | 'title' | 'options'
>;

export function isAvailable(poll: LivePoll, now: number) {
  return (
    poll._status === 'published' &&
    !poll.deletedAt &&
    (!poll.publishedAt || Date.parse(poll.publishedAt) <= now) &&
    Boolean(poll.title?.trim()) &&
    poll.options?.length >= 2 &&
    poll.options.every((choice) => Boolean(choice.id && choice.label?.trim()))
  );
}
export function isOpen(endsAt: string, now: number) {
  return Date.parse(endsAt) > now;
}

export type PollRow = {
  optionId: string;
  votes: number;
  selected: boolean;
};

export function summarize(poll: Pick<Poll, 'options'>, counts: PollRow[]) {
  const values = poll.options.flatMap(({ id, label }) => {
    if (!id) return [];
    const count = counts.find((row) => row.optionId === id);
    return [{ id, label, votes: count?.votes ?? 0, selected: count?.selected ?? false }];
  });
  const total = values.reduce((sum, option) => sum + option.votes, 0);
  const top = Math.max(0, ...values.map((option) => option.votes));
  const leaders = values.filter((option) => option.votes === top);
  return {
    total,
    winnerId: top > 0 && leaders.length === 1 ? (leaders[0]?.id ?? null) : null,
    selected: values.find((choice) => choice.selected)?.id ?? null,
    options: values.map(({ id, label, votes }) => ({
      id,
      label,
      votes,
      percent: total ? Math.round((100 * votes) / total) : 0,
    })),
  };
}
