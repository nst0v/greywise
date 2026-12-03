import { describe, expect, it } from 'vitest';

import { publicFanCities } from './cities';
import { canSubmitToContest, canVoteInContest, validContestTransition } from './contest-policy';

const now = Date.parse('2026-12-10T12:00:00Z');
const contest = {
  status: 'voting',
  startsAt: '2026-12-01T00:00:00Z',
  endsAt: '2026-12-09T00:00:00Z',
  votingEndsAt: '2026-12-11T00:00:00Z',
};
const user = { _verified: true, createdAt: '2026-12-07T12:00:00Z' };

describe('contest boundaries', () => {
  it('requires verification and exactly three days of account age', () => {
    expect(canVoteInContest(user, contest, now)).toBe(true);
    expect(canVoteInContest({ ...user, _verified: false }, contest, now)).toBe(false);
    expect(canVoteInContest({ ...user, createdAt: '2026-12-07T12:00:00.001Z' }, contest, now)).toBe(
      false,
    );
    expect(canVoteInContest({ ...user, bannedAt: '2026-12-08' }, contest, now)).toBe(false);
  });
  it('allows changes until the exclusive voting deadline', () => {
    expect(canVoteInContest(user, contest, Date.parse(contest.votingEndsAt) - 1)).toBe(true);
    expect(canVoteInContest(user, contest, Date.parse(contest.votingEndsAt))).toBe(false);
    expect(canVoteInContest(user, { ...contest, status: 'closed' }, now)).toBe(false);
    expect(
      canVoteInContest(user, { ...contest, votingStartsAt: '2026-12-10T13:00:00Z' }, now),
    ).toBe(false);
  });
  it('enforces submission times and forward-only state changes', () => {
    expect(canSubmitToContest({ ...contest, status: 'submissions' }, now)).toBe(false);
    expect(canSubmitToContest({ ...contest, status: 'active' }, Date.parse(contest.startsAt))).toBe(
      true,
    );
    expect(validContestTransition('draft', 'submissions')).toBe(true);
    expect(validContestTransition('active', 'voting')).toBe(true);
    expect(validContestTransition('closed', 'voting')).toBe(false);
  });
});

it('reveals only catalog city centroids with at least three distinct fans', () => {
  expect(
    publicFanCities(
      [
        { city: 'kyiv', fansCount: 2, uploadsCount: 30 },
        { city: 'private home address', fansCount: 5, uploadsCount: 5 },
        { city: 'berlin', fansCount: 3, uploadsCount: 8 },
      ],
      'uk',
    ),
  ).toEqual([
    { id: 'berlin', name: 'Берлін', lat: 52.52, lng: 13.41, fansCount: 3, uploadsCount: 8 },
  ]);
});
