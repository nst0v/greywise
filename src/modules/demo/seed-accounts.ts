import 'server-only';

import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

import { env } from '@/lib/env';
import { getLevel } from '@/modules/badges/levels';
import { fanCities } from '@/modules/fan-creations/cities';

import { readDemoPhoto, uploadFile } from './assets';
import { ru } from './content.ru';
import { uk } from './content.uk';
import { staffHandles } from './fan-handles';
import { fanIdentity } from './personas';
import { demoPhoto, photoAlt } from './photos';
import { at, demoContext, demoDate } from './writer';

import type { DemoWriter } from './writer';
import type { Locale } from '@/i18n/config';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export const demoTexts = { ru, uk };

export async function seedAccounts(
  payload: Payload,
  writer: DemoWriter,
  batch: string,
  now: number,
) {
  const credentials: { role: string; email: string; password: string; nickname: string }[] = [];
  const fans: User[] = [];
  const staff: User[] = [];
  const legal = await payload.find({
    collection: 'pages',
    overrideAccess: true,
    depth: 0,
    limit: 10,
    where: { key: { in: ['community-rules', 'personal-data-consent'] } },
  });
  const rulesVersion = legal.docs.find((page) => page.key === 'community-rules')?.documentVersion;
  const pdVersion = legal.docs.find(
    (page) => page.key === 'personal-data-consent',
  )?.documentVersion;
  if (!rulesVersion || !pdVersion) throw new Error('Run pnpm db:seed for the legal baseline.');
  for (let index = 0; index < 304; index++) {
    const role = index === 0 ? 'artist' : index < 4 ? 'moderator' : 'fan';
    const fanIndex = index - 4;
    const identity =
      role === 'fan'
        ? fanIdentity(fanIndex)
        : {
            locale: index === 3 ? ('uk' as const) : ('ru' as const),
            nickname: at(staffHandles, index),
          };
    const locale: Locale = identity.locale;
    const city = at(fanCities, Math.max(0, fanIndex));
    const joined = role === 'fan' ? 0.1 + 59 * (1 - (fanIndex / 299) ** 0.65) : 60;
    const password = randomBytes(24).toString('base64url');
    const email = `demo-${role}-${index}@greywiese.invalid`;
    const photo = demoPhoto(index, 'avatar');
    const avatar = await writer.bilingual(
      'media',
      (language) => ({ alt: photoAlt(photo, language) }),
      uploadFile(
        await readDemoPhoto(photo, true),
        `demo-${batch}-avatar-${index}.webp`,
        'image/webp',
      ),
    );
    const user = await writer.create('users', {
      email,
      password,
      nickname: identity.nickname,
      bio: ru.bio,
      locale,
      roles: [role],
      currency: locale === 'ru' ? 'RUB' : 'UAH',
      timezone: 'UTC',
      _verified: true,
      avatar: avatar.id,
      interests: ['music', index % 2 ? 'blog' : 'fanArt'],
      consentPdAt: demoDate(now, joined),
      consentRulesAt: demoDate(now, joined),
      consentPdVersion: pdVersion,
      consentRulesVersion: rulesVersion,
      ageConfirmedAt: demoDate(now, joined),
      ageConfirmedMinimum: 16,
      onboardingCompletedAt: demoDate(now, joined),
      createdAt: demoDate(now, joined),
      lastSeenAt: demoDate(now, Math.min((index % 8) / 3, joined / 2)),
      city: city.id,
      countryCode: 'ZZ',
      privacy: {
        publicProfile: true,
        showBadges: true,
        showUploads: true,
        showCity: true,
        hideActivity: false,
      },
    });
    if (role === 'fan') {
      const xp = 15 + Math.floor(joined * (4 + (fanIndex % 47)));
      await writer.create('xpEvents', {
        user: user.id,
        type: 'manual',
        amount: xp,
        eventKey: `demo:${batch}:xp:${fanIndex}`,
        occurredAt: demoDate(now, joined / 2),
      });
      await writer.counters('users', user.id, { xp, level: getLevel(xp).level });
      fans.push({ ...user, xp, level: getLevel(xp).level });
      if ([0, 3].includes(fanIndex))
        credentials.push({ role: `fan-${locale}`, email, password, nickname: user.nickname });
    } else {
      staff.push(user);
      credentials.push({ role, email, password, nickname: user.nickname });
    }
  }
  const artist = staff[0];
  if (!artist) throw new Error('Demo artist missing');
  const plans = await payload.find({
    collection: 'plans',
    overrideAccess: true,
    depth: 0,
    limit: 3,
    sort: 'level',
    where: { isActive: { equals: true }, code: { in: ['fan', 'star', 'legend'] } },
  });
  if (plans.docs.length !== 3)
    throw new Error('Demo requires the three system plans: run pnpm db:seed.');
  const badges = await payload.find({
    collection: 'badges',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    sort: 'id',
    where: { isActive: { equals: true } },
  });

  for (const [index, fan] of fans.entries()) {
    const pinned: number[] = [];
    const earnedCatalog = badges.docs.filter(
      (badge) =>
        badge.code === 'level-newcomer' ||
        (badge.code === 'level-fan' && (fan.xp ?? 0) >= 100) ||
        (badge.code === 'level-superfan' && (fan.xp ?? 0) >= 500) ||
        (badge.code === 'level-legend' && (fan.xp ?? 0) >= 2000),
    );
    for (let award = 0; award < earnedCatalog.length; award++) {
      const badge = at(earnedCatalog, award);
      const earned = await writer.create('userBadges', {
        user: fan.id,
        badge: badge.id,
        awardedAt: demoDate(
          now,
          Math.max(0.001, (now - Date.parse(fan.createdAt)) / 86_400_000 / (award + 2)),
        ),
        sourceKey: `demo:${batch}:badge:${index}:${award}`,
        ...(award === 0 ? { pinnedPosition: 0 } : {}),
      });
      if (award === 0) pinned.push(earned.id);
    }
    await payload.update({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      depth: 0,
      context: { ...demoContext },
      data: { pinnedBadges: pinned },
    });
    if (index >= 25) continue;
    const plan = at(plans.docs, index);
    const currency = fan.locale === 'uk' ? 'UAH' : 'RUB';
    const amount = plan.prices.find(
      (price) => price.currency === currency && price.interval === 'month',
    )?.amount;
    if (!amount) throw new Error('Missing local plan price');
    const subscription = await writer.create('subscriptions', {
      user: fan.id,
      plan: plan.id,
      status: 'active',
      provider: 'fake',
      interval: 'month',
      currency,
      amount,
      currentPeriodStart: demoDate(now, 8 + (index % 12)),
      currentPeriodEnd: demoDate(now, -22 + (index % 12)),
      createdAt: demoDate(now, 8 + (index % 12)),
      providerSubscriptionId: `demo-${batch}-${index}`,
    });
    await writer.create('payments', {
      user: fan.id,
      subscription: subscription.id,
      status: 'succeeded',
      provider: 'fake',
      currency,
      amount,
      paidAt: demoDate(now, 8 + (index % 12)),
      createdAt: demoDate(now, 8 + (index % 12)),
      idempotencyKey: `demo:${batch}:vip:${index}`,
      providerPaymentId: `demo-${batch}-vip-${index}`,
      payload: { demo: true, mode: 'test' },
    });
    await payload.update({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      depth: 0,
      context: { ...demoContext, subscriptionEvent: true },
      data: { roles: ['fan', 'vip'] },
    });
    fan.roles = ['fan', 'vip'];
  }
  await mkdir('.local', { recursive: true, mode: 0o700 });
  const credentialsFile =
    new URL(env.DATABASE_URI).pathname === '/greywiese'
      ? '.local/demo-credentials.json'
      : '.local/demo-credentials-verification.json';
  await writeFile(credentialsFile, `${JSON.stringify(credentials, null, 2)}\n`, {
    mode: 0o600,
  });
  return { artist, moderators: staff.slice(1), fans };
}

export type DemoAccounts = Awaited<ReturnType<typeof seedAccounts>>;
