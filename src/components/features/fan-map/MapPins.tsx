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
          <Heart color={color} key={color} needle={colors.length === 1} />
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
  onEdit,
  onRead,
  view,
  bounds,
  size,
  explore,
}: {
  groups: Group[];
  atLimit: boolean;
  onEdit?: () => void;
  onRead: (group: Group) => void;
  view: View;
  bounds: Size;
  size: Size;
  explore: (point: Point) => void;
}) {
  const t = useTranslations('badges.atlas');
  return (
    <>
      {groups.map((group) => {
        const { x, y, count, colors } = group;
        const left = (x - view.x) * size.width + bounds.width / 2;
        const top = (y - view.y) * size.height + bounds.height / 2;
        if (left < 0 || left > bounds.width || top < 0 || top > bounds.height + 36) return null;
        const key = x + ',' + y;
        const marker = {
          className: styles.pin,
          style: {
            ...at(group),
            '--pin-start': left,
            '--pin-end': bounds.width - left,
          },
          'data-low': top < (group.own ? 50 : 40),
          'data-own-pin': group.own ? '' : undefined,
          'data-color': colors[0],
        };
        const head = (
          <PinHead
            colors={atLimit ? colors : colors.slice(0, 1)}
            count={count > 1 ? count : undefined}
          />
        );
        if (group.own && onEdit) {
          return (
            <button
              key={key}
              type="button"
              {...marker}
              aria-label={t('move')}
              aria-description={count > 1 ? t('count', { count }) : undefined}
              aria-haspopup="dialog"
              onClick={onEdit}
            >
              {head}
            </button>
          );
        }
        if (group.own)
          return (
            <span key={key} {...marker}>
              {head}
            </span>
          );
        const zoom = group.multiplePlaces && !atLimit;
        return (
          <button
            key={key}
            type="button"
            {...marker}
            data-cluster={zoom || undefined}
            data-pin-details={zoom ? undefined : ''}
            aria-haspopup={zoom ? undefined : 'dialog'}
            aria-label={zoom ? t('group', { count }) : t('explore')}
            aria-description={!zoom && count > 1 ? t('count', { count }) : undefined}
            onClick={() => (zoom ? explore(group) : onRead(group))}
          >
            {head}
          </button>
        );
      })}
    </>
  );
}
