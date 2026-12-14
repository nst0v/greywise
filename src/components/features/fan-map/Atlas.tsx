import { Globe2, Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { groupPins, project, world, zoomAt } from '@/modules/fan-map/atlas';

import styles from './atlas.module.css';
import { useAtlas } from './use-atlas';

import type { Point, Size, View } from '@/modules/fan-map/atlas';
import type { FanMapState, Pin } from '@/modules/fan-map/schema';

const position = ({ x, y }: Point) => ({ left: x * 100 + '%', top: y * 100 + '%' });

export function Atlas({
  state,
  pin,
  choose,
  initial = world,
  labels,
}: {
  state?: FanMapState;
  pin: Pin | null;
  choose: (pin: Pin) => void;
  initial?: View;
  labels?: (view: View, size: Size, bounds: Size) => React.ReactNode;
}) {
  const t = useTranslations('badges.atlas');
  const editing = !state;
  const { ref, view, size, bounds, setView, handlers } = useAtlas(pin, initial, choose);
  const gap = size.width / view.zoom < 620 ? 21 : 23;
  const groups = useMemo(
    () => (state ? groupPins(state, { width: size.width, height: size.height }, gap) : []),
    [state, size.width, size.height, gap],
  );
  const zoom = (factor: number) =>
    setView(zoomAt(view.zoom === 1 && pin ? project(pin) : view, view.zoom * factor));
  return (
    <div className={styles.frame} data-editing={editing}>
      <div className={styles.surface} data-zoomed={view.zoom > 1}>
        <span
          aria-hidden
          className={styles.plane}
          style={
            view.zoom === 1
              ? undefined
              : {
                  width: size.width,
                  height: size.height,
                  transform: `translate(${-view.x * 100}%,${-view.y * 100}%)`,
                }
          }
        >
          <svg className={styles.land} viewBox="0 0 7200 3600" preserveAspectRatio="none">
            <use href="/icons/world.svg#grid" className={styles.grid} />
            <use href="/icons/world.svg#land" />
          </svg>
          {view.zoom === 1 && !editing && (
            <span className={styles.oceans}>
              <span>{t('pacific')}</span>
              <span>{t('atlantic')}</span>
              <span>{t('indian')}</span>
            </span>
          )}
          {view.zoom >= 3 && labels?.(view, size, bounds)}
          {groups
            .filter(
              ({ x, y }) =>
                Math.abs(x - view.x) * size.width <= bounds.width / 2 + 40 &&
                Math.abs(y - view.y) * size.height <= bounds.height / 2 + 55,
            )
            .map(({ x, y, count }) => (
              <span
                className={styles.needle}
                style={position({ x, y })}
                data-cluster={count > 1}
                key={x + ',' + y}
              >
                <span>{count > 1 ? count : null}</span>
              </span>
            ))}
          {pin && (
            <span
              data-own-pin=""
              data-south={view.zoom === 1 && project(pin).y * size.height < 44}
              className={styles.needle}
              style={position(project(pin))}
            >
              <span />
            </span>
          )}
        </span>
        <button
          ref={ref}
          type="button"
          className={styles.target}
          data-atlas=""
          data-zoomed={view.zoom > 1}
          aria-label={editing ? t('select') : t('map')}
          {...handlers}
        />
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          disabled={view.zoom >= 24}
          aria-label={t('zoomIn')}
          title={t('zoomIn')}
          onClick={() => zoom(2)}
        >
          <Plus aria-hidden size={19} />
        </button>
        <button
          type="button"
          disabled={view.zoom === 1}
          aria-label={t('zoomOut')}
          title={t('zoomOut')}
          onClick={() => zoom(0.5)}
        >
          <Minus aria-hidden size={19} />
        </button>
        {view.zoom > 1 && (
          <button
            type="button"
            aria-label={t('reset')}
            title={t('reset')}
            onClick={() => setView(world)}
          >
            <Globe2 aria-hidden size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
