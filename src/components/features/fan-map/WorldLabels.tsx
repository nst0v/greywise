import { useTranslations } from 'next-intl';

import { project } from '@/modules/fan-map/atlas';

import styles from './atlas.module.css';

import type { Locale } from '@/i18n/config';
import type { Point, Size } from '@/modules/fan-map/atlas';

const countries = [
  ['CA', 59, -107],
  ['US', 38, -101],
  ['BR', -10, -53],
  ['AR', -40, -66],
  ['GL', 68, -42],
  ['RU', 63, 90],
  ['DZ', 27, 2],
  ['SD', 16, 30],
  ['AO', -12, 17],
  ['KZ', 48, 68],
  ['CN', 36, 101],
  ['IN', 23, 78],
  ['AU', -24, 134],
  ['MX', 24, -103],
  ['MN', 46, 104],
  ['ZA', -30, 24],
] as const;

export function WorldLabels({
  locale,
  groups,
  size,
}: {
  locale: Locale;
  groups: Point[];
  size: Size;
}) {
  const t = useTranslations('badges.atlas');
  const names = new Intl.DisplayNames(locale, { type: 'region' });
  return (
    <>
      {countries.map(([code, lat, lng]) => {
        const { x, y } = project({ lat, lng });
        const label = names.of(code);
        if (
          !label ||
          groups.some(
            (p) =>
              Math.abs(p.x - x) * size.width < label.length * 4 + 20 &&
              (p.y - y) * size.height > -8 &&
              (p.y - y) * size.height < 50,
          )
        )
          return null;
        return (
          <span
            key={code}
            className={styles.country}
            style={{ left: x * 100 + '%', top: y * 100 + '%' }}
          >
            {label}
          </span>
        );
      })}
      <div className={styles.oceans}>
        <span>{t('pacific')}</span>
        <span>{t('atlantic')}</span>
        <span>{t('indian')}</span>
      </div>
    </>
  );
}
