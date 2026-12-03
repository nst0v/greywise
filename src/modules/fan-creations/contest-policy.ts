export type ContestClock = {
  status: string;
  startsAt: string;
  endsAt: string;
  votingStartsAt?: string | null;
  votingEndsAt?: string | null;
};

export function canonicalContestStatus(
  status: string,
): 'draft' | 'submissions' | 'voting' | 'closed' | 'canceled' {
  if (status === 'upcoming') return 'draft';
  if (status === 'active') return 'submissions';
  if (status === 'finished') return 'closed';
  if (
    status === 'submissions' ||
    status === 'voting' ||
    status === 'closed' ||
    status === 'canceled'
  )
    return status;
  return 'draft';
}

export function canSubmitToContest(contest: ContestClock, now = Date.now()) {
  return (
    canonicalContestStatus(contest.status) === 'submissions' &&
    Date.parse(contest.startsAt) <= now &&
    now < Date.parse(contest.endsAt)
  );
}

export function canVoteInContest(
  user: {
    _verified?: boolean | null;
    createdAt: string;
    bannedAt?: string | null;
    deletedAt?: string | null;
  },
  contest: ContestClock,
  now = Date.now(),
) {
  return (
    Boolean(user._verified) &&
    !user.bannedAt &&
    !user.deletedAt &&
    now - Date.parse(user.createdAt) >= 3 * 24 * 60 * 60 * 1000 &&
    canonicalContestStatus(contest.status) === 'voting' &&
    Date.parse(contest.votingStartsAt ?? contest.endsAt) <= now &&
    now < Date.parse(contest.votingEndsAt ?? '')
  );
}

export function validContestTransition(before: string, after: string) {
  const from = canonicalContestStatus(before);
  const to = canonicalContestStatus(after);
  if (from === to) return true;
  return (
    (
      {
        draft: ['submissions', 'canceled'],
        submissions: ['voting', 'canceled'],
        voting: ['closed', 'canceled'],
        closed: [],
        canceled: [],
      } as Record<string, string[]>
    )[from]?.includes(to) ?? false
  );
}
