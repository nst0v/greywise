import { useTranslations } from 'next-intl';
import { Fragment, useId } from 'react';

import { project } from '@/modules/fan-map/atlas';

import styles from './pins.module.css';

import type { Group, Point, Size, View } from '@/modules/fan-map/atlas';
import type { ColoredPin, PinColor } from '@/modules/fan-map/schema';

export const pinPaint = (color: PinColor) => `var(--color-pin-${color})`;
export const heartPath =
  'M24 37C22 37 6 26 6 15.8 6 5.2 18 2 24 11.1 30 2 42 5.2 42 15.8 42 26 26 37 24 37Z';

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
            <path
              d={heartPath}
              transform="translate(0 1.5)"
              strokeWidth="3.9"
              className={styles.rim}
            />
            <path d={heartPath} />
            <path d={heartPath} fill={'url(#' + id + '-light)'} />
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

function PinHead({ id, colors, count }: { id: string; colors: PinColor[]; count?: number }) {
  const gradient = useId();
  const mixed = colors.length > 1;
  return (
    <span aria-hidden className={styles.art}>
      <svg viewBox="0 0 48 56">
        {mixed && (
          <linearGradient id={gradient} x1="0.1" y1="0.32" x2="0.9" y2="0.68">
            {colors.map((color, i) => (
              <Fragment key={color}>
                <stop offset={i / colors.length} stopColor={pinPaint(color)} />
                <stop offset={(i + 1) / colors.length} stopColor={pinPaint(color)} />
              </Fragment>
            ))}
          </linearGradient>
        )}
        <use
          href={'#' + id}
          fill={mixed ? 'url(#' + gradient + ')' : pinPaint(colors[0] ?? 'red')}
        />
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
  groups: Group[];
  pin: ColoredPin | null;
  view: View;
  bounds: Size;
  size: Size;
  explore: (point: Point) => void;
}) {
  const id = useId();
  const t = useTranslations('badges.atlas');
  const own = pin && project(pin);
  // Lean the head inwards at the date line, keeping the needle on its exact cell.
  const lean = (point: Point) => {
    if ((1 - point.x) * size.width < 18) return 'left';
    if (point.x * size.width < 18) return 'right';
    if (
      own &&
      point !== own &&
      Math.hypot((own.x - point.x) * size.width, (own.y - point.y) * size.height) < 24
    )
      return point.x <= own.x ? 'left' : 'right';
  };
  const yOffset = (p: Point) => (p.y - view.y) * size.height + bounds.height / 2;
  return (
    <>
      <Enamel id={id} />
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
        return count > 1 ? (
          <button
            type="button"
            className={styles.pin}
            key={key}
            style={at(group)}
            data-lean={lean(group)}
            data-cluster="true"
            data-low={top < 40}
            aria-label={t('group', { count })}
            onClick={() => explore(group)}
          >
            <PinHead id={id} colors={colors} count={count} />
          </button>
        ) : (
          <span
            key={key}
            className={styles.pin}
            style={at(group)}
            data-lean={lean(group)}
            data-low={top < 34}
            data-color={colors[0]}
          >
            <PinHead id={id} colors={colors} />
          </span>
        );
      })}
      {own && pin && (
        <span
          className={styles.pin}
          data-own-pin=""
          data-color={pin.color}
          data-low={yOffset(own) < 50}
          style={at(own)}
          data-lean={lean(own)}
        >
          <PinHead id={id} colors={[pin.color]} />
        </span>
      )}
    </>
  );
}
