import 'server-only';

import type { DemoWriter } from './writer';
import type { Poll } from '@/payload-types';
import type { PayloadRequest } from 'payload';

export async function demoVoters(
  req: PayloadRequest,
  start: number,
  limit: number,
  exclude: number[] = [],
) {
  const candidates = await req.payload.find({
    req,
    overrideAccess: true,
    depth: 0,
    collection: 'users',
    limit,
    sort: 'id',
    where: {
      ...(exclude.length ? { id: { not_in: exclude } } : {}),
      demo: { equals: true },
      roles: { contains: 'fan' },
      createdAt: { less_than_equal: new Date(start).toISOString() },
      deletedAt: { exists: false },
      anonymizedAt: { exists: false },
      bannedAt: { exists: false },
    },
    select: { demo: true, roles: true, email: true },
  });
  const voters = new Set<number>();
  for (const user of candidates.docs) {
    if (
      user.demo &&
      user.roles.includes('fan') &&
      /^demo-fan-\d+@greywiese\.invalid$/u.test(user.email) &&
      !exclude.includes(user.id)
    )
      voters.add(user.id);
  }
  return voters.size === limit ? [...voters] : null;
}

export function choicesFor(counts: readonly number[]) {
  return counts.flatMap((count, i) => Array.from({ length: count }, () => i));
}

export async function writeDemoVotes(
  writer: DemoWriter,
  poll: Poll,
  voters: number[],
  choices: number[],
  start: number,
  end: number,
) {
  if (!poll.demo || voters.length !== choices.length || !(start <= end))
    throw new Error('Invalid demo poll batch.');
  for (const [index, user] of voters.entries()) {
    // A stride coprime to all three sample sizes interleaves the options.
    const choice = choices[(index * 47) % choices.length];
    const optionId = choice === undefined ? undefined : poll.options[choice]?.id;
    if (!optionId) throw new Error('Missing demo option.');
    await writer.create('pollVotes', {
      poll: poll.id,
      user,
      optionId,
      createdAt: new Date(
        start + ((index + 1) * (end - start)) / (voters.length + 1),
      ).toISOString(),
    });
  }
}
