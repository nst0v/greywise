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
}: {
  groups: Group[];
  atLimit: boolean;
  onEdit?: () => void;
  onRead: (group: Group) => void;
  view: View;
  bounds: Size;
  size: Size;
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
          'data-personal': group.own ? '' : undefined,
          'data-color': colors[0],
        };
        const visible = atLimit ? colors : colors.slice(0, 1);
        const multiple = group.cells.length > 1;
        const openLabel = count > 1 ? t('group', { count }) : t('explore');
        if (group.own) {
          if (!onEdit)
            return (
              <span key={key} {...marker} data-own-pin="">
                <PinHead colors={visible} />
              </span>
            );
          return (
            <span key={key} {...marker} className={styles.pin + ' ' + styles.personal}>
              <button
                type="button"
                data-own-pin=""
                data-color={colors[0]}
                aria-label={t('move')}
                aria-haspopup="dialog"
                onClick={onEdit}
              >
                <PinHead colors={visible} />
              </button>
              {count > 1 && (
                <button
                  type="button"
                  data-cluster={multiple || undefined}
                  data-pin-details={multiple ? undefined : ''}
                  aria-label={openLabel}
                  aria-haspopup="dialog"
                  onClick={() => onRead(group)}
                >
                  <span className={styles.number}>{count > 999 ? '999+' : count}</span>
                </button>
              )}
            </span>
          );
        }
        return (
          <button
            key={key}
            type="button"
            {...marker}
            data-cluster={multiple || undefined}
            data-pin-details={multiple ? undefined : ''}
            aria-haspopup="dialog"
            aria-label={openLabel}
            onClick={() => onRead(group)}
          >
            <PinHead colors={visible} count={count > 1 ? count : undefined} />
          </button>
        );
      })}
    </>
  );
}
