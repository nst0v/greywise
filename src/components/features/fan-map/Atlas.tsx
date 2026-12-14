import { ChevronRight, Expand, Globe2, Minus, Plus, UsersRound } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { groupPins, ownMarker, project, world, zoomAt } from '@/modules/fan-map/atlas';

import styles from './atlas.module.css';
import { FullMap } from './FullMap';
import { MapPins } from './MapPins';
import { PinNotes } from './PinNotes';
import { useAtlas } from './use-atlas';
import { WorldLabels } from './WorldLabels';

import type { Locale } from '@/i18n/config';
import type { Group, Size, View } from '@/modules/fan-map/atlas';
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
  onEdit,
  viewRef,
  initial = world,
  labels,
  locale,
  paused = false,
  expanded = false,
}: {
  pin: ColoredPin | null;
  viewRef?: React.RefObject<View | undefined>;
  initial?: View;
  labels?: (view: View, size: Size, bounds: Size) => React.ReactNode;
  locale: Locale;
  paused?: boolean;
  expanded?: boolean;
} & (
  | { state: FanMapState; onEdit: (view: View) => void; choose?: never }
  | { state?: never; onEdit?: never; choose: (pin: Pin) => void }
)) {
  const t = useTranslations('badges.atlas');
  const editing = !state;
  const [reading, setReading] = useState<Group | 'all'>();
  const [large, setLarge] = useState(false);
  const expandedView = useRef<View | undefined>(undefined);
  const count = useMemo(() => state?.pins.reduce((n, point) => n + point.count, 0) ?? 0, [state]);
  const { ref, view, size, bounds, flyTo, handlers, maxZoom } = useAtlas(
    pin,
    initial,
    choose,
    expanded,
  );
  useLayoutEffect(() => {
    if (viewRef) viewRef.current = view;
  }, [view, viewRef]);
  const groups = useMemo(() => {
    if (!state) return pin ? [ownMarker(pin)] : [];
    // The personal heart and its count need a wider touch target.
    return groupPins(state, { width: size.width, height: size.height }, 44, 55);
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
  function focusMap(target: View) {
    ref.current?.focus({ preventScroll: true });
    flyTo(target);
  }
  return (
    <>
      <div className={styles.frame} data-editing={editing} data-full={expanded}>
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
        <div
          ref={ref}
          className={styles.surface}
          data-zoomed={detailed}
          data-atlas={editing ? undefined : ''}
          data-measured={bounds.measured}
          role={editing ? undefined : 'group'}
          aria-label={editing ? undefined : t('map')}
          aria-description={!editing && count ? t('hint') : undefined}
          tabIndex={editing ? undefined : 0}
          {...handlers}
        >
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
          {detailed && bounds.measured && !paused && !large && (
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
          {editing && (
            <button
              type="button"
              className={styles.target}
              data-atlas=""
              data-measured={bounds.measured}
              data-zoomed={detailed}
              aria-label={t('select')}
            />
          )}
          <div className={styles.plane} style={plane}>
            <MapPins
              groups={groups}
              onEdit={onEdit ? () => onEdit(view) : undefined}
              onRead={setReading}
              atLimit={view.zoom >= maxZoom}
              view={view}
              bounds={bounds}
              size={size}
            />
          </div>
        </div>
        {detailed && <div className={styles.credit}>{credits}</div>}
        {reading && (
          <PinNotes
            group={reading}
            locale={locale}
            onClose={() => setReading(undefined)}
            onLocate={(point) => focusMap(zoomAt(project(point), 48))}
            onZoom={
              reading !== 'all' && view.zoom < maxZoom
                ? () => focusMap(zoomAt(reading, view.zoom * 4))
                : undefined
            }
          />
        )}
      </div>
      {state && (
        <div className={styles.toolbar}>
          <button
            type="button"
            data-pin-list=""
            aria-haspopup="dialog"
            disabled={!count}
            onClick={() => setReading('all')}
          >
            <UsersRound size={17} aria-hidden />
            {t('count', { count })}
            {count > 0 && <ChevronRight size={16} aria-hidden />}
          </button>
          {!expanded && (
            <Dialog.Root
              open={large}
              onOpenChange={(open) => {
                setLarge(open);
                if (!open && expandedView.current) flyTo(expandedView.current);
              }}
            >
              <Dialog.Trigger data-expand-map="" aria-label={t('expand')}>
                <Expand size={17} aria-hidden />
                <span>{t('expand')}</span>
              </Dialog.Trigger>
              {large && (
                <FullMap
                  own={!!state.own}
                  initial={view}
                  viewRef={expandedView}
                  onEdit={(current) => {
                    setLarge(false);
                    onEdit(current);
                  }}
                >
                  {(edit) => (
                    <Atlas
                      expanded
                      locale={locale}
                      state={state}
                      pin={state.own}
                      viewRef={expandedView}
                      initial={view}
                      onEdit={edit}
                    />
                  )}
                </FullMap>
              )}
            </Dialog.Root>
          )}
        </div>
      )}
    </>
  );
}
