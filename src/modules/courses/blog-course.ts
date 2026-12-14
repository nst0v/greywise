import { plainBody } from '@/modules/forum/content-threads';

import { ru } from './blog-course.ru';
import { uk } from './blog-course.uk';
import { blogCourseLegacyId, blogCourseSlug } from './blog-identity';

import type { Locale } from '@/i18n/config';
import type { Course } from '@/payload-types';

const copy = { ru, uk };

function feature([text, tooltip]: readonly [string, string], included = true) {
  return { text, tooltip, included };
}

function features(locale: Locale, plan: 'solo' | 'group' | 'personal') {
  const t = copy[locale];
  const guided = plan !== 'solo';
  return [
    feature(t.season),
    feature(t.practice),
    feature(t.channel),
    feature(t.spinOff),
    feature(t.journal, guided),
    feature(t.materials, guided),
    feature(t.expert, guided),
    feature(t.chat, guided),
    feature(t.finale, guided),
    ...(plan !== 'personal' ? [feature(t.groupMentoring, guided)] : []),
    ...(plan !== 'group' ? [feature(t.personalMentoring, guided)] : []),
    feature(t.sessions, plan === 'personal'),
    feature(t.special, plan === 'personal'),
    feature(t.access),
  ];
}

function prices(eur: number, rub: number) {
  return [
    { currency: 'EUR' as const, amount: eur },
    { currency: 'RUB' as const, amount: rub },
  ];
}

export function blogCourse(locale: Locale, photos: readonly [number, number, number]) {
  const t = copy[locale];
  const offers = [
    {
      key: 'solo',
      photo: photos[0],
      style: 'paper',
      status: 'available',
      accessAfterSeasonMonths: 1,
      prices: prices(60_000, 6_000_000),
      installment: { prices: prices(10_000, 1_000_000) },
    },
    {
      key: 'group',
      photo: photos[1],
      style: 'peach',
      status: 'available',
      accessAfterSeasonMonths: 3,
      prices: prices(80_000, 8_000_000),
      installment: { prices: prices(13_300, 1_333_300) },
    },
    {
      key: 'personal',
      photo: photos[2],
      style: 'olive',
      status: 'soldOut',
      accessAfterSeasonMonths: 6,
      prices: prices(100_000, 10_000_000),
      installment: { prices: prices(16_700, 1_666_700) },
    },
  ] as const;
  return {
    slug: blogCourseSlug,
    legacyId: blogCourseLegacyId,
    legacyUrl: 'https://www.greywiese.blog/',
    title: t.title,
    promise: t.promise,
    durationLabel: t.duration,
    description: plainBody(t.description),
    cover: photos[1],
    status: 'available',
    nativeCheckoutEnabled: true,
    tariffs: offers.map(({ key, ...offer }) => ({
      ...offer,
      name: t[key],
      features: features(locale, key),
    })),
  } satisfies Omit<Course, 'id' | 'createdAt' | 'updatedAt'>;
}
