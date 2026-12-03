import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { replayBadgeStream, replayFixtureSchema } from '../src/modules/badges/replay';

const input = process.argv[2] ?? 'fixtures';
const file = input.endsWith('.json') ? input : path.join(input, 'badges', 'events.json');
const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
const fixture = replayFixtureSchema.parse(parsed);
const state = replayBadgeStream(fixture.events, fixture.badges, fixture.now);
assert.deepEqual(state, fixture.expected, 'Prepared event stream differs from the expected state.');
assert.deepEqual(
  replayBadgeStream([...fixture.events, ...fixture.events], fixture.badges, fixture.now),
  state,
  'Replaying the stream must be idempotent.',
);
console.info(JSON.stringify({ ok: true, fixture: file, state }, null, 2));
