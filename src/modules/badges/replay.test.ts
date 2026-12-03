import { readFile } from 'node:fs/promises';

import { expect, it } from 'vitest';

import { replayBadgeStream, replayFixtureSchema } from './replay';

import type { BadgeInput } from './schemas';

it('replays the prepared stream to its expected state and the second pass changes nothing', async () => {
  const data: unknown = JSON.parse(await readFile('fixtures/badges/events.json', 'utf8'));
  const fixture = replayFixtureSchema.parse(data);
  const state = replayBadgeStream(fixture.events, fixture.badges, fixture.now);
  expect(state).toEqual(fixture.expected);
  expect(
    replayBadgeStream([...fixture.events, ...fixture.events], fixture.badges, fixture.now),
  ).toEqual(state);
});

it('keeps a completed streak after a gap and revokes it when a supporting visit is removed', () => {
  const visits: BadgeInput[] = [1, 2].map((day) => ({
    key: `visit-${day}`,
    userId: 1,
    type: 'DailyVisit',
    subjectCollection: 'visits',
    subjectId: String(day),
    occurredAt: `2026-12-0${day}T12:00:00.000Z`,
  }));
  const badges = [
    {
      code: 'streak',
      criteria: { type: 'streak' as const, event: 'DailyVisit' as const, days: 2 },
    },
  ];
  const now = '2026-12-20T12:00:00.000Z';
  expect(replayBadgeStream(visits, badges, now)[0]?.badges).toEqual(['streak']);
  const first = visits[0];
  if (!first) throw new Error('Missing visit fixture.');
  const removed: BadgeInput = {
    ...first,
    operation: 'revoke',
    revokedAt: '2026-12-03T12:00:00.000Z',
  };
  expect(replayBadgeStream([...visits, removed], badges, now)[0]?.badges).toEqual([]);
  expect(replayBadgeStream([...visits, removed, ...visits, removed], badges, now)).toEqual(
    replayBadgeStream([...visits, removed], badges, now),
  );
});
