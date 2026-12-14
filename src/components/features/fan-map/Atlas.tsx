import { Globe2, Minus, Plus } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { lazy, Suspense, useMemo } from 'react';

import { groupPins, ownMarker, project, world, zoomAt } from '@/modules/fan-map/atlas';

import styles from './atlas.module.css';
import { MapPins } from './MapPins';
import { useAtlas } from './use-atlas';
import { WorldLabels } from './WorldLabels';

import type { Locale } from '@/i18n/config';
import type { Size, View } from '@/modules/fan-map/atlas';
import type { ColoredPin, FanMapState, Pin } from '@/modules/fan-map/schema';

const VectorLayer = lazy(() =>
  import('./VectorLayer')
    .then(({ VectorLayer }) => ({ default: VectorLayer }))
    .catch(() => ({ default: () => <></> })),
);

export function Atlas({
  state,
  pin,
  choose,
  initial = world,
  labels,
  locale,
  paused = false,
}: {
  state?: FanMapState;
  pin: ColoredPin | null;
  choose: (pin: Pin) => void;
  initial?: View;
  labels?: (view: View, size: Size, bounds: Size) => React.ReactNode;
  locale: Locale;
  paused?: boolean;
}) {
  const t = useTranslations('badges.atlas');
  const editing = !state;
  const { ref, view, size, bounds, flyTo, handlers, maxZoom } = useAtlas(
    pin,
    initial,
    choose,
    editing,
  );
  const groups = useMemo(() => {
    if (!state) return pin ? [ownMarker(pin)] : [];
    return groupPins(state, { width: size.width, height: size.height }, 44);
  }, [state, pin, size.width, size.height]);
  const detailed = view.zoom > 1;
  const credits =
    detailed &&
    t.rich('sources', {
      tiles: (text) => (
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
          {text}
        </a>
      ),
      schema: (text) => (
        <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
          {text}
        </a>
      ),
      data: (text) => (
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          {text}
        </a>
      ),
    });
  const plane = {
    width: detailed ? size.width : undefined,
    height: detailed ? size.height : undefined,
    transform: `translate(${-view.x * 100}%,${-view.y * 100}%)`,
  };
  const zoom = (factor: number) =>
    flyTo(zoomAt(!detailed && pin ? project(pin) : view, view.zoom * factor));
  return (
    <div className={styles.frame} data-editing={editing}>
      <div className={styles.surface} data-zoomed={detailed}>
        <div className={styles.plane} style={plane} aria-hidden>
          <Image
            unoptimized
            data-world=""
            className={styles.land}
            src="/icons/fan-world.webp"
            alt=""
            fill
            priority
          />
        </div>
        {detailed && bounds.measured && !paused && (
          <Suspense fallback={null}>
            <VectorLayer view={view} width={size.width} locale={locale} />
          </Suspense>
        )}
        <div aria-hidden className={styles.plane + ' ' + styles.fallback} style={plane}>
          {view.zoom < 3 ? (
            <WorldLabels locale={locale} groups={groups} size={size} />
          ) : (
            labels?.(view, size, bounds)
          )}
        </div>
        <button
          ref={ref}
          type="button"
          className={styles.target}
          data-atlas=""
          data-measured={bounds.measured}
          data-zoomed={detailed}
          aria-label={editing ? t('select') : t('map')}
          {...handlers}
        />
        <div className={styles.plane} style={plane}>
          <MapPins
            groups={groups}
            atLimit={view.zoom >= maxZoom}
            view={view}
            bounds={bounds}
            size={size}
            explore={(point) => {
              ref.current?.focus({ preventScroll: true });
              flyTo(zoomAt(point, view.zoom * 4));
            }}
          />
        </div>
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          disabled={view.zoom >= maxZoom}
          aria-label={t('zoomIn')}
          title={t('zoomIn')}
          onClick={() => zoom(2)}
        >
          <Plus aria-hidden size={20} />
        </button>
        <button
          type="button"
          disabled={!detailed}
          aria-label={t('zoomOut')}
          title={t('zoomOut')}
          onClick={() => zoom(0.5)}
        >
          <Minus aria-hidden size={20} />
        </button>
        {detailed && (
          <button
            type="button"
            aria-label={t('reset')}
            title={t('reset')}
            onClick={() => flyTo(world)}
          >
            <Globe2 aria-hidden size={19} />
          </button>
        )}
      </div>
      {detailed && <div className={styles.credit}>{credits}</div>}
    </div>
  );
}
