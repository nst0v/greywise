import { useTranslations } from 'next-intl';

import { Heart } from './Heart';
import styles from './pins.module.css';

import type { Group, Point, Size, View } from '@/modules/fan-map/atlas';
import type { PinColor } from '@/modules/fan-map/schema';

function PinHead({ colors, count }: { colors: PinColor[]; count?: number }) {
  return (
    <span aria-hidden className={styles.art}>
      <span className={styles.head}>
        {colors.map((color) => (
          <Heart color={color} key={color} />
        ))}
        {count && <span className={styles.number}>{count > 999 ? '999+' : count}</span>}
      </span>
    </span>
  );
}

const at = (point: Point) => ({ left: point.x * 100 + '%', top: point.y * 100 + '%' });

export function MapPins({
  groups,
  atLimit,
  view,
  bounds,
  size,
  explore,
}: {
  groups: Group[];
  atLimit: boolean;
  view: View;
  bounds: Size;
  size: Size;
  explore: (point: Point) => void;
}) {
  const t = useTranslations('badges.atlas');
  // Point inward at the date line, keeping the tip on the selected cell.
  const lean = (point: Point) => {
    if ((1 - point.x) * size.width < 18) return 'left';
    if (point.x * size.width < 18) return 'right';
  };
  const yOffset = (p: Point) => (p.y - view.y) * size.height + bounds.height / 2;
  return (
    <>
      {groups.map((group) => {
        const { x, y, count, colors } = group;
        const top = yOffset(group);
        if (
          Math.abs(x - view.x) * size.width > bounds.width / 2 + 20 ||
          top < 0 ||
          top > bounds.height + 40
        )
          return null;
        const key = x + ',' + y;
        const marker = {
          className: styles.pin,
          style: at(group),
          'data-lean': lean(group),
          'data-low': top < (group.own ? 50 : 40),
          'data-own-pin': group.own ? '' : undefined,
          'data-color': colors[0],
        };
        return count > 1 && !atLimit ? (
          <button
            key={key}
            type="button"
            {...marker}
            data-cluster="true"
            aria-label={t('group', { count })}
            onClick={() => explore(group)}
          >
            <PinHead colors={colors.slice(0, 1)} count={count} />
          </button>
        ) : (
          <span
            key={key}
            {...marker}
            role={count > 1 ? 'img' : undefined}
            aria-label={count > 1 ? t('count', { count }) : undefined}
          >
            <PinHead colors={colors} count={count > 1 ? count : undefined} />
          </span>
        );
      })}
    </>
  );
}
