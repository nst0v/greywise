import { describe, expect, it } from 'vitest';

import { locales } from '@/i18n/config';
import { contentWriteSchema } from '@/modules/content/model-validation';
import { commerceWriteSchema } from '@/modules/schema/commerce-validation';

import { blogCourse } from './blog-course';

const photos = [11, 12, 13] as const;

describe('blog course offers', () => {
  it.each(locales)(
    'passes course validation and keeps sold-out and monthly terms in %s',
    (locale) => {
      const course = blogCourse(locale, photos);
      expect(contentWriteSchema.safeParse(course).success).toBe(true);
      expect(commerceWriteSchema.safeParse(course).success).toBe(true);
      expect(course.slug).toBe('blog-kotoryy-smog');
      expect(course.legacyId).toBe('greywiese.blog:root-course');
      expect(course.tariffs.map((t) => t.photo)).toEqual(photos);
      expect(course.tariffs.map((t) => t.style)).toEqual(['paper', 'peach', 'olive']);
      expect(course.tariffs.map((t) => t.status)).toEqual(['available', 'available', 'soldOut']);
      expect(course.tariffs.map((t) => t.accessAfterSeasonMonths)).toEqual([1, 3, 6]);
      expect(course.tariffs.map((t) => t.prices.map((p) => p.amount))).toEqual([
        [60_000, 6_000_000],
        [80_000, 8_000_000],
        [100_000, 10_000_000],
      ]);
      expect(course.tariffs.map((t) => t.installment.prices.map((p) => p.amount))).toEqual([
        [10_000, 1_000_000],
        [13_300, 1_333_300],
        [16_700, 1_666_700],
      ]);
      for (const tariff of course.tariffs) {
        expect(tariff.prices.map((p) => p.currency)).toEqual(['EUR', 'RUB']);
        expect(tariff.installment.prices.map((p) => p.currency)).toEqual(['EUR', 'RUB']);
        expect(tariff).not.toHaveProperty('seatsLeft');
        expect(tariff.installment).not.toHaveProperty('months');
        expect(tariff.features.every((feature) => feature.tooltip && feature.text)).toBe(true);
      }
    },
  );

  it.each(locales)('distinguishes exclusions from omitted mentoring rows in %s', (locale) => {
    const { tariffs } = blogCourse(locale, photos);
    expect(tariffs.map((plan) => plan.features.map((f) => Number(f.included)).join(''))).toEqual([
      '11110000000001',
      '1111111111001',
      '1111111111111',
    ]);
    const labels = tariffs.map((t) => t.features.map((f) => f.text));
    expect(labels[1]?.[9]).toBe(labels[0]?.[9]);
    expect(labels[2]?.[9]).toBe(labels[0]?.[10]);
    expect(labels[1]).not.toContain(labels[0]?.[10]);
    expect(labels[2]).not.toContain(labels[0]?.[9]);
    expect(labels.map((rows) => rows.at(-1))).toEqual(Array(3).fill(labels[0]?.at(-1)));
  });

  it('localizes titles, conditions and explanations for every tariff', () => {
    const russian = blogCourse('ru', photos);
    const ukrainian = blogCourse('uk', photos);
    expect(JSON.stringify(ukrainian)).not.toMatch(/[ыэъё]/iu);
    expect(ukrainian.title).not.toBe(russian.title);
    ukrainian.tariffs.forEach((tariff, index) => {
      const original = russian.tariffs[index];
      expect(tariff.name).not.toBe(original?.name);
      tariff.features.forEach((feature, row) => {
        expect(feature.text).not.toBe(original?.features[row]?.text);
        expect(feature.tooltip).not.toBe(original?.features[row]?.tooltip);
      });
    });
  });
});
