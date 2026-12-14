import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { project } from '@/modules/fan-map/atlas';

import styles from './pins.module.css';

import type { Point, Size, View } from '@/modules/fan-map/atlas';
import type { Pin } from '@/modules/fan-map/schema';

const heart = 'M24 37C22 37 6 26 6 15.8 6 5.2 18 2 24 11.1 30 2 42 5.2 42 15.8 42 26 26 37 24 37Z';

function Enamel({ id }: { id: string }) {
  return (
    <svg aria-hidden className={styles.definitions} width="0" height="0">
      <defs>
        <linearGradient id={id + '-light'} x1="0" y1="0" x2="0.22" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--color-white)', stopOpacity: 0.34 }} />
          <stop offset="0.45" style={{ stopColor: 'var(--color-white)', stopOpacity: 0 }} />
          <stop offset="1" style={{ stopColor: 'var(--color-reaction-ink)', stopOpacity: 0.34 }} />
        </linearGradient>
        <g id={id}>
          <path d="M24 52 41 54" strokeWidth="2" className={styles.shadow} />
          <path d="M24 53 22.7 31H25.4L24.6 52Z" className={styles.metal} />
          <path d="M23.4 32 24 49" strokeWidth="0.8" className={styles.reflection} />
          <g className={styles.enamel}>
            <path d={heart} transform="translate(0 1.5)" strokeWidth="3.9" className={styles.rim} />
            <path d={heart} fill="currentColor" />
            <path d={heart} fill={'url(#' + id + '-light)'} />
            <path
              d="M10 15C10.8 10.4 14.3 8.7 17.4 9.6"
              strokeWidth="2.3"
              className={styles.glint}
            />
          </g>
        </g>
      </defs>
    </svg>
  );
}

function PinHead({ id, count }: { id: string; count?: number }) {
  return (
    <span aria-hidden className={styles.art}>
      <svg viewBox="0 0 48 56">
        <use href={'#' + id} />
      </svg>
      {count && (
        <span className={styles.number} data-long={count >= 100}>
          {count > 999 ? '999+' : count}
        </span>
      )}
    </span>
  );
}

const at = (point: Point) => ({ left: point.x * 100 + '%', top: point.y * 100 + '%' });

export function MapPins({
  groups,
  pin,
  view,
  bounds,
  size,
  explore,
}: {
  groups: (Point & { count: number })[];
  pin: Pin | null;
  view: View;
  bounds: Size;
  size: Size;
  explore: (point: Point) => void;
}) {
  const id = useId();
  const t = useTranslations('badges.atlas');
  const own = pin && project(pin);
  const yOffset = (p: Point) => (p.y - view.y) * size.height + bounds.height / 2;
  return (
    <>
      <Enamel id={id} />
      {groups.map((group) => {
        const { x, y, count } = group;
        const top = yOffset(group);
        if (
          Math.abs(x - view.x) * size.width > bounds.width / 2 + 20 ||
          top < 0 ||
          top > bounds.height + 40
        )
          return null;
        const key = x + ',' + y;
        return count > 1 ? (
          <button
            type="button"
            className={styles.pin}
            key={key}
            style={at(group)}
            data-cluster="true"
            data-low={top < 40}
            aria-label={t('group', { count })}
            onClick={() => explore(group)}
          >
            <PinHead id={id} count={count} />
          </button>
        ) : (
          <span key={key} className={styles.pin} style={at(group)} data-low={top < 34}>
            <PinHead id={id} />
          </span>
        );
      })}
      {own && (
        <span className={styles.pin} data-own-pin="" data-low={yOffset(own) < 50} style={at(own)}>
          <PinHead id={id} />
        </span>
      )}
    </>
  );
}
